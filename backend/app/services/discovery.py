from __future__ import annotations

import json
import re
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..integrations.github import GitHubClient, GitHubError, GitHubRateLimitError
from ..models import (
    Application,
    AuditLog,
    Category,
    DiscoveryJob,
    License,
    Platform,
    Release,
    Tag,
    utcnow,
)
from ..utils import canonicalize_repository_url, slugify, truncate
from .health import classify_health
from .verification import (
    LICENSE_CATALOG,
    LicenseDecision,
    evaluate_repository,
)


DEFAULT_QUERIES: list[dict[str, str]] = [
    {"query": "topic:artificial-intelligence archived:false fork:false stars:>250", "category": "ai-machine-learning"},
    {"query": "topic:photo-editor archived:false fork:false stars:>200", "category": "photo-design"},
    {"query": "topic:video-editor archived:false fork:false stars:>200", "category": "video-audio"},
    {"query": "topic:productivity archived:false fork:false stars:>300", "category": "productivity"},
    {"query": "topic:developer-tools archived:false fork:false stars:>500", "category": "development"},
    {"query": "topic:privacy archived:false fork:false stars:>300", "category": "privacy-security"},
    {"query": "topic:education archived:false fork:false stars:>100", "category": "education"},
    {"query": "topic:utilities archived:false fork:false stars:>300", "category": "utilities"},
    {"query": "topic:ebook archived:false fork:false stars:>50", "category": "books-reading"},
    {"query": "topic:game archived:false fork:false stars:>100", "category": "games-play"},
    {"query": "topic:creative-coding archived:false fork:false stars:>100", "category": "creative-experiments"},
]

PLATFORM_MARKERS: dict[str, tuple[str, ...]] = {
    "Windows": ("windows", "win32", "win64"),
    "macOS": ("macos", "mac os", "macosx", "osx", "darwin"),
    "Linux": ("linux", "ubuntu", "debian", "flatpak", "appimage"),
    "Android": ("android",),
    "iOS": ("ios", "iphone", "ipad"),
    "Web": ("web", "webapp", "browser-based", "browser app", "browser-extension"),
}

CATEGORY_MARKERS: dict[str, tuple[str, ...]] = {
    "ai-machine-learning": ("ai", "artificial intelligence", "machine learning", "llm", "neural", "diffusion"),
    "photo-design": ("design", "photo", "image", "graphics", "drawing", "3d", "illustration", "vector"),
    "video-audio": ("video", "audio", "music", "media player", "streaming", "podcast", "editor"),
    "productivity": ("productivity", "notes", "note-taking", "task", "office", "calendar", "wiki", "document"),
    "development": ("developer", "programming", "code", "ide", "database", "api", "git", "framework", "cli"),
    "privacy-security": ("privacy", "security", "password", "encryption", "vpn", "messenger", "secure"),
    "education": ("education", "learning", "study", "flashcard", "school", "language", "science"),
    "utilities": ("utility", "file", "sync", "archive", "download", "usb", "system", "tool"),
    "books-reading": ("book", "books", "ebook", "ebooks", "epub", "reader", "reading", "comic", "comics", "audiobook", "audiobooks"),
    "games-play": ("game", "games", "arcade", "puzzle", "trivia", "dice", "board game", "playable"),
    "creative-experiments": ("creative", "generative", "art", "experiment", "visual", "canvas", "ambient", "demoscene"),
}


@dataclass
class QuerySpec:
    query: str
    category_hint: str | None = None


@dataclass
class DiscoveryResult:
    job_id: int
    status: str
    repositories_found: int
    published: int
    quarantined: int
    rejected: int
    warnings: list[str]


def _as_dict(item: Any) -> dict[str, Any]:
    return item if isinstance(item, dict) else item.model_dump()


def _parse_date(value: Any) -> datetime | None:
    if not value:
        return None
    if isinstance(value, datetime):
        return value
    try:
        parsed = datetime.fromisoformat(str(value).replace("Z", "+00:00"))
        return parsed if parsed.tzinfo else parsed.replace(tzinfo=timezone.utc)
    except ValueError:
        return None


def build_query_specs(queries: list[str] | None) -> list[QuerySpec]:
    if not queries:
        return [QuerySpec(**item) for item in DEFAULT_QUERIES]
    defaults = {item["query"]: item["category"] for item in DEFAULT_QUERIES}
    return [QuerySpec(query=query.strip(), category_hint=defaults.get(query.strip())) for query in queries if query.strip()]


def classify_category(topics: list[str], description: str, fallback: str | None = None) -> str:
    text = " ".join([*(topics or []), description or ""]).lower()
    scores = {
        slug: sum(1 for marker in markers if re.search(rf"\b{re.escape(marker)}\b", text))
        for slug, markers in CATEGORY_MARKERS.items()
    }
    best_slug, best_score = max(scores.items(), key=lambda item: item[1])
    if best_score > 0:
        return best_slug
    return fallback or "utilities"


def detect_platforms(topics: list[str], description: str, homepage: str | None = None) -> list[str]:
    text = " ".join([*(topics or []), description or "", homepage or ""]).lower()
    detected = []
    for platform, markers in PLATFORM_MARKERS.items():
        if any(re.search(rf"(?<![a-z0-9]){re.escape(marker)}(?![a-z0-9])", text) for marker in markers):
            detected.append(platform)
    return detected


def detect_software_types(topics: list[str], name: str, platforms: list[str]) -> list[str]:
    topics = [topic.lower() for topic in (topics or [])]
    types: list[str] = []
    if any(topic in {"cli", "command-line", "command-line-tool", "terminal"} for topic in topics):
        types.append("Command-line tool")
    if any("library" in topic or "framework" in topic for topic in topics):
        types.append("Library or framework")
    if any(topic in {"self-hosted", "selfhosted", "docker", "server"} for topic in topics):
        types.append("Self-hosted application")
    if "Web" in platforms:
        types.append("Browser-based application")
    if "Android" in platforms or "iOS" in platforms:
        types.append("Mobile application")
    if (not types or any(platform in platforms for platform in ("Windows", "macOS", "Linux"))) and not any(
        t in types for t in ("Command-line tool", "Library or framework", "Self-hosted application")
    ):
        types.append("Desktop application")
    if not types:
        types.append("Self-hosted application")
    return list(dict.fromkeys(types))


def _get_or_create_license(
    db: Session, decision: LicenseDecision | None, raw_name: str | None = None
) -> License | None:
    if not decision or not decision.spdx_id:
        return None
    existing = db.scalar(select(License).where(License.spdx_id == decision.spdx_id))
    if existing:
        return existing
    catalog = LICENSE_CATALOG.get(decision.spdx_id)
    license_obj = License(
        spdx_id=decision.spdx_id,
        name=catalog[0] if catalog else (decision.license_name or raw_name or decision.spdx_id),
        osi_approved=bool(catalog[1]) if catalog else decision.osi_approved,
        url=catalog[2] if catalog else None,
        policy_notes=(
            "On FreeVault's reviewed allowlist."
            if catalog
            else "Not on the reviewed allowlist; retained for audit only."
        ),
        allowed=bool(catalog),
    )
    db.add(license_obj)
    db.flush()
    return license_obj


def _get_or_create_platform(db: Session, name: str) -> Platform:
    existing = db.scalar(select(Platform).where(Platform.name == name))
    if existing:
        return existing
    platform = Platform(name=name, slug=slugify(name), sort_order=list(PLATFORM_MARKERS).index(name))
    db.add(platform)
    db.flush()
    return platform


def _get_or_create_tags(db: Session, topics: list[str]) -> list[Tag]:
    tags: list[Tag] = []
    for topic in (topics or [])[:10]:
        clean = re.sub(r"^[._-]+|[._-]+$", "", topic.strip().lower())
        if not clean or len(clean) > 80:
            continue
        slug = slugify(clean)
        existing = db.scalar(select(Tag).where(Tag.slug == slug))
        if existing:
            tags.append(existing)
            continue
        tag = Tag(tag_name=clean.replace("-", " ").replace("_", " "), slug=slug)
        db.add(tag)
        db.flush()
        tags.append(tag)
    return tags


def _fallback_category(db: Session, hint: str | None) -> Category:
    if hint:
        category = db.scalar(select(Category).where(Category.slug == hint))
        if category:
            return category
    category = db.scalar(select(Category).order_by(Category.sort_order))
    if category:
        return category
    category = Category(
        name="Utilities",
        slug="utilities",
        description="Practical tools that make everyday computer tasks easier.",
        icon="wrench",
        accent="#fbbf24",
        sort_order=99,
    )
    db.add(category)
    db.flush()
    return category


def _ensure_unique_slug(db: Session, base: str, repository_name: str) -> str:
    slug = base
    counter = 2
    while db.scalar(select(Application.id).where(Application.slug == slug)):
        slug = f"{slugify(repository_name)}-{counter}"
        counter += 1
    return slug


def _create_application_from_repo(
    db: Session,
    repo: dict[str, Any],
    *,
    category: Category,
    decision: LicenseDecision,
    eligibility_status: str,
    reasons: list[str],
    platforms: list[str],
    software_types: list[str],
    release: dict[str, Any] | None,
    now: datetime,
) -> Application:
    description = (repo.get("description") or "No description supplied by the repository.").strip()
    name = (repo.get("name") or "Unknown project").replace("-", " ").replace("_", " ").strip()
    name = name[:1].upper() + name[1:]
    repo_url = canonicalize_repository_url(repo.get("html_url") or repo.get("url") or "")
    owner, repo_name = (repo.get("full_name") or "/").split("/", 1)
    platform_objects = [_get_or_create_platform(db, platform) for platform in platforms]
    tags = _get_or_create_tags(db, repo.get("topics") or [])
    license_obj = _get_or_create_license(db, decision, (repo.get("license") or {}).get("name"))
    homepage = (repo.get("homepage") or "").strip() or None
    release_url = release.get("url") if release else None
    latest_version = release.get("version") if release else None

    discovered_slug = slugify(f"{owner}-{repo_name}")
    slug = _ensure_unique_slug(db, discovered_slug, repo_name)
    app = Application(
        name=name,
        slug=slug,
        short_description=truncate(description, 240),
        description=(
            f"{description}\n\nThis listing was generated from public GitHub metadata. "
            "FreeVault has not independently audited the project's code, dependencies, "
            "or hosted services."
        ),
        repository_url=repo_url,
        repository_owner=owner,
        repository_name=repo_name,
        website_url=homepage if homepage and homepage.startswith("http") else None,
        download_url=release_url or f"{repo_url}/releases",
        docs_url=repo_url,
        category=category,
        license=license_obj,
        latest_version=latest_version,
        release_date=release.get("published_at") if release else None,
        last_activity=_parse_date(repo.get("pushed_at") or repo.get("updated_at")),
        health_status=classify_health(
            is_archived=bool(repo.get("archived")),
            last_activity=_parse_date(repo.get("pushed_at") or repo.get("updated_at")),
            latest_release=release.get("published_at") if release else None,
            now=now,
        ),
        verification_status=eligibility_status,
        verification_note=" ".join(reasons),
        license_evidence=(
            f"GitHub license metadata reports {decision.spdx_id or 'an unrecognized license'}. "
            "Automated metadata check; this is not a legal review of dependencies or bundled assets."
        ),
        software_types=software_types,
        features=[],
        limitations=[
            "FreeVault has not yet reviewed this project's documentation, bundled components, or hosted services.",
            "Check the official project site for requirements and current limitations before installing.",
        ],
        install_instructions=(
            "Use the official download page listed here. Installation steps vary by platform, "
            "so follow the project's own documentation."
        ),
        stars=int(repo.get("stargazers_count") or 0),
        forks=int(repo.get("forks_count") or 0),
        open_issues=int(repo.get("open_issues_count") or 0),
        is_featured=False,
        is_archived=bool(repo.get("archived")),
        source="github",
        discovered_at=now,
        last_checked=now,
        license_checked_at=now,
    )
    app.platforms = platform_objects
    app.tags = tags
    db.add(app)
    db.flush()

    if release and release.get("version"):
        db.add(
            Release(
                application_id=app.id,
                version=str(release["version"])[:100],
                release_url=release.get("url"),
                published_at=release.get("published_at"),
                notes=release.get("notes"),
                fetched_at=now,
            )
        )

    db.add(
        AuditLog(
            application_id=app.id,
            check_type="discovery",
            result=eligibility_status,
            details=json.dumps(
                {
                    "repository": repo.get("full_name"),
                    "license": decision.spdx_id,
                    "platforms": platforms,
                    "reasons": reasons,
                }
            ),
            checked_at=now,
        )
    )
    return app


async def run_discovery(
    db: Session,
    *,
    queries: list[str] | None = None,
    per_query: int = 5,
    client: GitHubClient | None = None,
) -> DiscoveryResult:
    """Discover GitHub projects while enforcing the deterministic eligibility policy."""
    specs = build_query_specs(queries)
    if not specs:
        raise ValueError("At least one discovery query is required.")
    per_query = max(1, min(per_query, 15))
    now = utcnow()
    job = DiscoveryJob(
        query=" | ".join(spec.query for spec in specs),
        status="running",
        started_at=now,
    )
    db.add(job)
    db.commit()
    db.refresh(job)

    warnings: list[str] = []
    published_count = quarantined_count = rejected_count = found_count = 0
    rate_limited = False

    async def process(gh: GitHubClient) -> None:
        nonlocal found_count, published_count, quarantined_count, rejected_count, rate_limited
        for spec in specs:
            try:
                repositories = await gh.search_repositories(spec.query, per_page=per_query)
            except GitHubRateLimitError as exc:
                warnings.append(str(exc))
                rate_limited = True
                break
            except GitHubError as exc:
                warnings.append(f"Search failed for '{spec.query}': {exc}")
                continue

            found_count += len(repositories)
            for repo in repositories:
                repo_data = _as_dict(repo)
                full_name = repo_data.get("full_name") or ""
                if "/" not in full_name:
                    warnings.append("A GitHub result was missing a canonical repository name.")
                    continue

                canonical_url = canonicalize_repository_url(
                    repo_data.get("html_url") or f"https://github.com/{full_name}"
                )
                existing = db.scalar(
                    select(Application).where(Application.repository_url == canonical_url)
                )
                if existing:
                    db.add(
                        AuditLog(
                            application_id=existing.id,
                            job_id=job.id,
                            check_type="duplicate",
                            result="skipped",
                            details=json.dumps({"repository": full_name}),
                            checked_at=utcnow(),
                        )
                    )
                    db.commit()
                    continue

                owner, repo_name = full_name.split("/", 1)
                release = None
                try:
                    release = await gh.get_latest_release(owner, repo_name)
                except GitHubRateLimitError as exc:
                    warnings.append(str(exc))
                    rate_limited = True
                except GitHubError as exc:
                    warnings.append(f"Release lookup failed for {full_name}: {exc}")

                topics = repo_data.get("topics") or []
                description = repo_data.get("description") or ""
                platforms = detect_platforms(topics, description, repo_data.get("homepage"))
                license_meta = repo_data.get("license") or {}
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
                category_slug = classify_category(
                    topics, description, spec.category_hint
                ) if not spec.category_hint else spec.category_hint
                category = _fallback_category(db, category_slug)
                software_types = detect_software_types(topics, repo_data.get("name", ""), platforms)

                try:
                    _create_application_from_repo(
                        db,
                        repo_data,
                        category=category,
                        decision=eligibility.license or LicenseDecision(
                            "quarantine", None, None, "License evidence unavailable."
                        ),
                        eligibility_status=eligibility.status,
                        reasons=eligibility.reasons,
                        platforms=platforms,
                        software_types=software_types,
                        release=release,
                        now=utcnow(),
                    )
                    db.commit()
                except Exception as exc:  # A single bad repository must not stop the job.
                    db.rollback()
                    warnings.append(f"Could not store {full_name}: {exc}")
                    continue

                if eligibility.status == "published":
                    published_count += 1
                elif eligibility.status == "quarantined":
                    quarantined_count += 1
                else:
                    rejected_count += 1

            if rate_limited:
                break

    if client is not None:
        await process(client)
    else:
        async with GitHubClient() as gh:
            await process(gh)

    job = db.get(DiscoveryJob, job.id)
    if job is None:
        raise RuntimeError("Discovery job disappeared while running.")
    job.repositories_found = found_count
    job.projects_published = published_count
    job.projects_quarantined = quarantined_count
    job.projects_rejected = rejected_count
    job.finished_at = utcnow()
    job.error_details = "\n".join(warnings) if warnings else None
    if warnings and (published_count or quarantined_count or rejected_count):
        job.status = "completed_with_warnings"
    elif warnings and not (published_count or quarantined_count or rejected_count):
        job.status = "failed"
    else:
        job.status = "completed"
    db.commit()

    return DiscoveryResult(
        job_id=job.id,
        status=job.status,
        repositories_found=found_count,
        published=published_count,
        quarantined=quarantined_count,
        rejected=rejected_count,
        warnings=warnings,
    )
