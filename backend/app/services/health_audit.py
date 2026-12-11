from __future__ import annotations

import json
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..integrations.github import GitHubClient, GitHubError, GitHubRateLimitError
from ..models import Application, AuditLog, utcnow
from ..utils import parse_github_url
from .health import classify_health
from .links import check_links
from .verification import normalize_license


async def audit_health(
    db: Session,
    *,
    check_official_links: bool = True,
    limit: int = 100,
    client: GitHubClient | None = None,
) -> dict[str, Any]:
    """Verify repository status, licenses, activity and official website links.

    Failed GitHub requests never erase previously valid project information.
    """
    applications = list(
        db.scalars(
            select(Application)
            .where(Application.verification_status == "published")
            .order_by(Application.last_checked.asc().nulls_first())
            .limit(limit)
        )
        .unique()
        .all()
    )

    checked = 0
    archived = 0
    quarantined = 0
    license_changes = 0
    warnings: list[str] = []
    link_failures = 0

    async def process(gh: GitHubClient) -> None:
        nonlocal checked, archived, quarantined, license_changes, link_failures
        for app in applications:
            parsed = parse_github_url(app.repository_url)
            if not parsed:
                warnings.append(f"{app.name}: unsupported repository URL.")
                continue
            owner, name = parsed
            checked += 1
            try:
                repo = await gh.get_repository(owner, name)
            except GitHubRateLimitError as exc:
                warnings.append(str(exc))
                db.add(
                    AuditLog(
                        application_id=app.id,
                        check_type="repository_health",
                        result="rate_limited",
                        details=str(exc),
                        checked_at=utcnow(),
                    )
                )
                db.commit()
                break
            except GitHubError as exc:
                warnings.append(f"{app.name}: {exc}")
                db.add(
                    AuditLog(
                        application_id=app.id,
                        check_type="repository_health",
                        result="error",
                        details=str(exc),
                        checked_at=utcnow(),
                    )
                )
                db.commit()
                continue

            now = utcnow()
            if repo is None:
                app.health_status = "unknown"
                app.verification_status = "quarantined"
                app.verification_note = (
                    "Repository is no longer publicly accessible. Manual review is required "
                    "before this listing can be published again."
                )
                app.last_checked = now
                quarantined += 1
                db.add(
                    AuditLog(
                        application_id=app.id,
                        check_type="repository_health",
                        result="unavailable",
                        details="GitHub returned 404 for the repository.",
                        checked_at=now,
                    )
                )
                db.commit()
                continue

            archived_flag = bool(repo.get("archived"))
            last_activity = repo.get("pushed_at")
            app.is_archived = archived_flag
            app.stars = int(repo.get("stargazers_count") or app.stars or 0)
            app.forks = int(repo.get("forks_count") or app.forks or 0)
            app.open_issues = int(repo.get("open_issues_count") or app.open_issues or 0)
            app.last_activity = _parse_date(last_activity)
            app.health_status = classify_health(
                is_archived=archived_flag,
                last_activity=app.last_activity,
                latest_release=app.release_date,
            )
            app.last_checked = now
            app.license_checked_at = now
            details: dict[str, Any] = {
                "archived": archived_flag,
                "health": app.health_status,
                "stars": app.stars,
            }

            if archived_flag:
                app.verification_status = "rejected"
                app.verification_note = (
                    "The project was archived by its maintainers and was removed from "
                    "public discovery. Its historical metadata is retained for audit."
                )
                archived += 1
                db.add(
                    AuditLog(
                        application_id=app.id,
                        check_type="repository_health",
                        result="archived",
                        details=json.dumps(details),
                        checked_at=now,
                    )
                )
                db.commit()
                continue

            new_license = normalize_license((repo.get("license") or {}).get("spdx_id"))
            old_license = app.license.spdx_id if app.license else None
            if new_license and old_license and new_license != old_license:
                license_changes += 1
                quarantined += 1
                app.verification_status = "quarantined"
                app.verification_note = (
                    f"License evidence changed from {old_license} to {new_license}. "
                    "The listing was quarantined for manual revalidation."
                )
                details["license_change"] = {"from": old_license, "to": new_license}
                db.add(
                    AuditLog(
                        application_id=app.id,
                        check_type="license_revalidation",
                        result="quarantined",
                        details=json.dumps(details),
                        checked_at=now,
                    )
                )
                db.commit()
                continue
            if not new_license and old_license:
                # Missing license metadata on an otherwise valid repository does
                # not prove the license was removed, so preserve the previous
                # finding and flag it for review without unpublishing the app.
                warnings.append(f"{app.name}: GitHub did not return license metadata this run.")
                db.add(
                    AuditLog(
                        application_id=app.id,
                        check_type="license_revalidation",
                        result="inconclusive",
                        details="GitHub omitted license metadata; previous evidence preserved.",
                        checked_at=now,
                    )
                )

            app.last_checked = now
            db.add(
                AuditLog(
                    application_id=app.id,
                    check_type="repository_health",
                    result=app.health_status,
                    details=json.dumps(details),
                    checked_at=now,
                )
            )
            db.commit()

    if client is not None:
        await process(client)
    else:
        async with GitHubClient() as gh:
            await process(gh)

    if check_official_links:
        urls = [app.website_url for app in applications if app.website_url]
        results = await check_links(urls)
        now = utcnow()
        for app in applications:
            if not app.website_url or app.website_url not in results:
                continue
            result = results[app.website_url]
            app.website_ok = result.ok
            app.last_link_check = now
            if not result.ok:
                link_failures += 1
            db.add(
                AuditLog(
                    application_id=app.id,
                    check_type="official_link",
                    result="ok" if result.ok else "unreachable",
                    details=json.dumps(
                        {"url": result.url, "status": result.status_code, "error": result.error}
                    ),
                    checked_at=now,
                )
            )
        db.commit()

    return {
        "checked": checked,
        "archived": archived,
        "quarantined": quarantined,
        "license_changes": license_changes,
        "link_failures": link_failures,
        "warnings": warnings,
    }


def _parse_date(value: Any):
    from datetime import datetime, timezone

    if not value:
        return None
    if isinstance(value, datetime):
        return value
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    except ValueError:
        return None
