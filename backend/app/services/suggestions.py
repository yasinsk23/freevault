"""Public "suggest an app" submissions with deterministic auto-verification.

A visitor supplies a GitHub repository. FreeVault fetches the repository's
public metadata, applies the same eligibility policy used by discovery, and
publishes the listing only when every automated check passes. Results are
stored so the operator can see what was submitted and why it was rejected.
"""

from __future__ import annotations

import json
import re
from datetime import timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..integrations.github import GitHubClient, GitHubError, GitHubRateLimitError
from ..models import Application, AuditLog, Suggestion, utcnow
from ..utils import canonicalize_repository_url, parse_github_url
from .discovery import (
    _as_dict,
    _create_application_from_repo,
    _fallback_category,
    _parse_date,
    classify_category,
    detect_platforms,
    detect_software_types,
)
from .verification import LicenseDecision, evaluate_repository

MIN_STARS = 200
ACTIVE_WINDOW = timedelta(days=365)

_SHORTHAND = re.compile(r"^[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+$")

# Repository names that say nothing about the product. When one of these is
# used, the owner name is a better human-readable title (for example
# "zen-browser/desktop" becomes "Zen Browser").
_GENERIC_REPO_NAMES = {
    "app",
    "application",
    "client",
    "core",
    "desktop",
    "frontend",
    "main",
    "repo",
    "server",
    "source",
    "web",
}


class SuggestionError(RuntimeError):
    """A submission could not be processed, with an operator-safe message."""


class SuggestionInputError(SuggestionError):
    """The submitted repository value is not a usable GitHub repository reference."""


def parse_repository_input(value: str) -> tuple[str, str]:
    """Turn ``owner/repo`` or a GitHub URL into an (owner, name) pair."""
    text = (value or "").strip()
    if text.startswith("git@github.com:"):
        text = "https://github.com/" + text.split(":", 1)[1]
    if not re.match(r"^https?://", text, re.IGNORECASE):
        text = f"https://github.com/{text}"

    parsed = parse_github_url(text)
    if not parsed:
        raise SuggestionInputError(
            "Enter a public GitHub repository as owner/repo or a full github.com URL."
        )
    owner, name = parsed
    if not _SHORTHAND.match(f"{owner}/{name}"):
        raise SuggestionInputError("That repository name contains unsupported characters.")
    return owner, name


def _suggestion_payload(
    *,
    status: str,
    repository_url: str,
    reason: str,
    repository_full_name: str | None = None,
    application: Application | None = None,
    stars: int | None = None,
    license_id: str | None = None,
    suggestion: Suggestion | None = None,
) -> dict[str, Any]:
    return {
        "id": suggestion.id if suggestion else None,
        "status": status,
        "repository_url": repository_url,
        "repository_full_name": repository_full_name,
        "name": application.name if application else None,
        "slug": application.slug if application else None,
        "url": f"/apps/{application.slug}" if application else None,
        "reason": reason,
        "stars": stars,
        "license": license_id,
        "created_at": suggestion.created_at if suggestion else None,
    }


def _record(
    db: Session,
    *,
    repository_url: str,
    repository_full_name: str | None,
    note: str | None,
    status: str,
    reason: str,
    application_id: int | None = None,
) -> Suggestion:
    suggestion = Suggestion(
        repository_url=repository_url,
        repository_full_name=repository_full_name,
        note=(note or "").strip()[:500] or None,
        status=status,
        reason=reason,
        application_id=application_id,
    )
    db.add(suggestion)
    db.flush()
    return suggestion


def suggestion_receipt(db: Session, suggestion_id: int) -> dict[str, Any] | None:
    suggestion = db.get(Suggestion, suggestion_id)
    if suggestion is None:
        return None
    application = suggestion.application
    if application is not None and application.verification_status != "published":
        application = None
    return {
        "id": suggestion.id,
        "status": suggestion.status,
        "repository_url": suggestion.repository_url,
        "repository_full_name": suggestion.repository_full_name,
        "name": application.name if application else None,
        "slug": application.slug if application else None,
        "url": f"/apps/{application.slug}" if application else None,
        "reason": suggestion.reason,
        "created_at": suggestion.created_at,
    }


async def submit_suggestion(
    db: Session,
    *,
    repository: str,
    note: str | None = None,
    client: GitHubClient | None = None,
) -> dict[str, Any]:
    """Verify and, when eligible, publish a suggested GitHub repository."""
    owner, name = parse_repository_input(repository)
    canonical_url = canonicalize_repository_url(f"https://github.com/{owner}/{name}")
    full_name = f"{owner}/{name}"

    existing = db.scalar(select(Application).where(Application.repository_url == canonical_url))
    if existing:
        reason = f"This project is already listed as {existing.name}."
        record = _record(
            db,
            repository_url=canonical_url,
            repository_full_name=full_name,
            note=note,
            status="duplicate",
            reason=reason,
            application_id=existing.id,
        )
        db.commit()
        db.refresh(record)
        return _suggestion_payload(
            status="duplicate",
            repository_url=canonical_url,
            repository_full_name=full_name,
            application=existing,
            reason=reason,
            suggestion=record,
        )

    async def verify(
        gh: GitHubClient,
    ) -> tuple[dict[str, Any] | None, dict[str, Any] | None, str | None]:
        repo = await gh.get_repository(owner, name)
        release = None
        readme = None
        if repo:
            try:
                release = await gh.get_latest_release(owner, name)
            except GitHubRateLimitError:
                raise
            except GitHubError:
                release = None
            try:
                readme = await gh.get_readme_text(owner, name)
            except GitHubRateLimitError:
                raise
            except GitHubError:
                readme = None
        return repo, release, readme

    try:
        if client is not None:
            repo, release, readme = await verify(client)
        else:
            async with GitHubClient() as gh:
                repo, release, readme = await verify(gh)
    except GitHubRateLimitError as exc:
        raise SuggestionError(
            "GitHub's public API is temporarily rate-limited. Try again in a few minutes."
        ) from exc
    except GitHubError as exc:
        raise SuggestionError(f"GitHub could not be reached: {exc}") from exc

    if not repo:
        reason = "No public GitHub repository exists at that address."
        record = _record(
            db,
            repository_url=canonical_url,
            repository_full_name=full_name,
            note=note,
            status="rejected",
            reason=reason,
        )
        db.commit()
        db.refresh(record)
        return _suggestion_payload(
            status="rejected",
            repository_url=canonical_url,
            repository_full_name=full_name,
            reason=reason,
            suggestion=record,
        )

    repo_data = _as_dict(repo)
    full_name = repo_data.get("full_name") or full_name
    canonical_url = canonicalize_repository_url(
        repo_data.get("html_url") or f"https://github.com/{full_name}"
    )
    stars = int(repo_data.get("stargazers_count") or 0)
    last_activity = _parse_date(repo_data.get("pushed_at") or repo_data.get("updated_at"))
    license_meta = repo_data.get("license") or {}
    topics = repo_data.get("topics") or []
    description = repo_data.get("description") or ""
    platform_text = "\n".join(
        [
            description,
            readme or "",
            " ".join((release or {}).get("assets") or []),
        ]
    )
    platforms = detect_platforms(topics, platform_text, repo_data.get("homepage"))

    eligibility = evaluate_repository(
        is_public=not bool(repo_data.get("private")),
        archived=bool(repo_data.get("archived")),
        fork=bool(repo_data.get("fork")),
        description=description,
        spdx_id=license_meta.get("spdx_id"),
        license_name=license_meta.get("name"),
        has_platform_evidence=bool(platforms),
        has_download_evidence=True,
    )

    reasons = list(eligibility.reasons)
    status = eligibility.status
    now = utcnow()

    if status != "rejected" and stars < MIN_STARS:
        status = "rejected"
        reasons = [
            f"This project has {stars:,} stars. FreeVault auto-publishes only projects "
            f"with at least {MIN_STARS:,} stars, so smaller projects need a manual review."
        ]
    if status != "rejected":
        if last_activity is None or now - last_activity > ACTIVE_WINDOW:
            status = "rejected"
            reasons = [
                "This project has not been updated in the last 12 months, so it does not "
                "meet FreeVault's active-maintenance requirement."
            ]

    if status != "published":
        reason = " ".join(reasons) or "The repository did not pass FreeVault's eligibility checks."
        record = _record(
            db,
            repository_url=canonical_url,
            repository_full_name=full_name,
            note=note,
            status=status,
            reason=reason,
        )
        db.commit()
        db.refresh(record)
        return _suggestion_payload(
            status=status,
            repository_url=canonical_url,
            repository_full_name=full_name,
            reason=reason,
            stars=stars,
            license_id=license_meta.get("spdx_id"),
            suggestion=record,
        )

    category_slug = classify_category(topics, description)
    category = _fallback_category(db, category_slug)
    software_types = detect_software_types(topics, repo_data.get("name", ""), platforms)

    owner_name, repo_name = full_name.split("/", 1)
    if repo_name.lower() in _GENERIC_REPO_NAMES:
        repo_data = {
            **repo_data,
            "name": owner_name.replace("-", " ").replace("_", " ").title(),
        }

    try:
        app = _create_application_from_repo(
            db,
            repo_data,
            category=category,
            decision=eligibility.license
            or LicenseDecision("quarantine", None, None, "License evidence unavailable."),
            eligibility_status="published",
            reasons=["Suggested by a visitor and verified against public GitHub metadata."],
            platforms=platforms,
            software_types=software_types,
            release=release,
            now=now,
        )
        db.add(
            AuditLog(
                application_id=app.id,
                check_type="suggestion",
                result="published",
                details=json.dumps({"repository": full_name, "stars": stars}),
                checked_at=now,
            )
        )
        record = _record(
            db,
            repository_url=canonical_url,
            repository_full_name=full_name,
            note=note,
            status="published",
            reason="Passed every automated check and was published immediately.",
            application_id=app.id,
        )
        db.commit()
        db.refresh(app)
        db.refresh(record)
    except Exception as exc:  # Never leave a half-written listing behind.
        db.rollback()
        raise SuggestionError(
            "The repository passed verification but the listing could not be saved. "
            "Please try again later."
        ) from exc

    return _suggestion_payload(
        status="published",
        repository_url=canonical_url,
        repository_full_name=full_name,
        reason="Passed every automated check and was published immediately.",
        application=app,
        stars=stars,
        license_id=license_meta.get("spdx_id"),
        suggestion=record,
    )
