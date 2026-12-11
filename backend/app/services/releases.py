from __future__ import annotations

import json
from datetime import datetime
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..integrations.github import GitHubClient, GitHubError, GitHubRateLimitError
from ..models import Application, AuditLog, Release, utcnow
from ..utils import parse_github_url


async def refresh_releases(
    db: Session,
    *,
    slugs: list[str] | None = None,
    limit: int = 50,
    client: GitHubClient | None = None,
) -> dict[str, Any]:
    """Refresh release metadata without overwriting valid data on API failures."""
    stmt = select(Application).where(Application.verification_status == "published")
    if slugs:
        stmt = stmt.where(Application.slug.in_(slugs))
    else:
        stmt = stmt.order_by(Application.last_checked.asc().nulls_first()).limit(limit)
    applications = list(db.scalars(stmt).unique().all())

    checked = 0
    updated = 0
    new_releases = 0
    errors = 0
    warnings: list[str] = []

    async def process(gh: GitHubClient) -> None:
        nonlocal checked, updated, new_releases, errors
        for app in applications:
            parsed = parse_github_url(app.repository_url)
            if not parsed:
                warnings.append(f"{app.name}: repository is not a supported GitHub URL.")
                continue
            checked += 1
            owner, name = parsed
            try:
                release = await gh.get_latest_release(owner, name)
            except GitHubRateLimitError as exc:
                errors += 1
                warnings.append(str(exc))
                db.add(
                    AuditLog(
                        application_id=app.id,
                        check_type="release_check",
                        result="rate_limited",
                        details=str(exc),
                        checked_at=utcnow(),
                    )
                )
                db.commit()
                break
            except GitHubError as exc:
                errors += 1
                warnings.append(f"{app.name}: {exc}")
                db.add(
                    AuditLog(
                        application_id=app.id,
                        check_type="release_check",
                        result="error",
                        details=str(exc),
                        checked_at=utcnow(),
                    )
                )
                db.commit()
                # Keep previous version, date, and release URL intact.
                continue

            now = utcnow()
            if release is None:
                app.last_checked = now
                db.add(
                    AuditLog(
                        application_id=app.id,
                        check_type="release_check",
                        result="no_release",
                        details="No published GitHub release was found. Existing data was preserved.",
                        checked_at=now,
                    )
                )
                db.commit()
                continue

            version = str(release.get("version") or "").strip()
            if not version:
                errors += 1
                warnings.append(f"{app.name}: GitHub returned a release without a version.")
                continue

            changed = version != app.latest_version
            if changed:
                app.latest_version = version[:100]
                app.release_date = release.get("published_at")
                if release.get("url"):
                    app.download_url = release["url"]
                updated += 1

            app.last_checked = now
            if not db.scalar(
                select(Release.id).where(
                    Release.application_id == app.id,
                    Release.version == version[:100],
                )
            ):
                db.add(
                    Release(
                        application_id=app.id,
                        version=version[:100],
                        release_url=release.get("url"),
                        published_at=release.get("published_at"),
                        notes=release.get("notes"),
                        fetched_at=now,
                    )
                )
                new_releases += 1

            db.add(
                AuditLog(
                    application_id=app.id,
                    check_type="release_check",
                    result="updated" if changed else "current",
                    details=json.dumps(
                        {"version": version, "release_date": str(release.get("published_at") or "")}
                    ),
                    checked_at=now,
                )
            )
            db.commit()

    if client is not None:
        await process(client)
    else:
        async with GitHubClient() as gh:
            await process(gh)

    return {
        "checked": checked,
        "updated": updated,
        "new_releases": new_releases,
        "errors": errors,
        "warnings": warnings,
    }
