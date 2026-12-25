from __future__ import annotations

import json
from datetime import datetime, timedelta, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Application, AuditLog, Category, License, Platform, Release, Tag
from .seed_curated import CURATED_APPS, CURATED_CATEGORIES, QUARANTINED_APPS
from .seed_data import APPS, CATEGORIES, PLATFORMS
from .seed_extra import EXTRA_APPS, EXTRA_CATEGORIES
from .services.verification import LICENSE_CATALOG
from .utils import parse_github_url, slugify


def _parse_date(value: str) -> datetime:
    return datetime.fromisoformat(value).replace(tzinfo=timezone.utc)


def _license_row(spdx: str) -> License:
    catalog = LICENSE_CATALOG.get(spdx)
    if catalog is None:
        return License(
            spdx_id=spdx,
            name="Creative Commons Attribution 4.0 International",
            osi_approved=False,
            url=None,
            policy_notes="Not on the reviewed allowlist; retained for audit only.",
            allowed=False,
        )
    return License(
        spdx_id=spdx,
        name=catalog[0],
        osi_approved=catalog[1],
        url=catalog[2],
        policy_notes="On FreeVault's reviewed OSI-approved allowlist.",
        allowed=True,
    )


def seed_database(db: Session) -> dict[str, int]:
    """Idempotently create the curated catalog. Existing entries are preserved."""
    now = datetime.now(timezone.utc)

    categories: dict[str, Category] = {}
    for data in [*CATEGORIES, *EXTRA_CATEGORIES, *CURATED_CATEGORIES]:
        category = db.scalar(select(Category).where(Category.slug == data["slug"]))
        if category is None:
            category = Category(**data)
            db.add(category)
            db.flush()
        else:
            # Keep descriptive metadata current without replacing relationships.
            category.name = data["name"]
            category.description = data["description"]
            category.icon = data["icon"]
            category.accent = data["accent"]
            category.sort_order = data["sort_order"]
        categories[data["slug"]] = category

    platforms: dict[str, Platform] = {}
    for index, name in enumerate(PLATFORMS):
        platform = db.scalar(select(Platform).where(Platform.name == name))
        if platform is None:
            platform = Platform(name=name, slug=slugify(name), sort_order=index)
            db.add(platform)
            db.flush()
        platforms[name] = platform

    licenses: dict[str, License] = {}
    for spdx in sorted({item["license"] for item in [*APPS, *EXTRA_APPS, *CURATED_APPS, *QUARANTINED_APPS]}):
        license_obj = db.scalar(select(License).where(License.spdx_id == spdx))
        if license_obj is None:
            license_obj = _license_row(spdx)
            db.add(license_obj)
            db.flush()
        licenses[spdx] = license_obj

    tags: dict[str, Tag] = {}
    for tag_name in sorted(
        {tag for item in [*APPS, *EXTRA_APPS, *CURATED_APPS, *QUARANTINED_APPS] for tag in item["tags"]}
    ):
        tag_slug = slugify(tag_name)
        tag = db.scalar(select(Tag).where(Tag.slug == tag_slug))
        if tag is None:
            tag = Tag(tag_name=tag_name, slug=tag_slug)
            db.add(tag)
            db.flush()
        tags[tag_slug] = tag

    created = 0
    skipped = 0
    for index, data in enumerate([*APPS, *EXTRA_APPS, *CURATED_APPS]):
        existing = db.scalar(select(Application).where(Application.slug == data["slug"]))
        if existing is not None:
            skipped += 1
            continue

        repo_url = data["repo"].rstrip("/")
        parsed = parse_github_url(repo_url)
        if parsed:
            owner, repo_name = parsed
        else:
            from urllib.parse import urlparse

            segments = [part for part in urlparse(repo_url).path.split("/") if part]
            owner = segments[0] if segments else "official"
            repo_name = segments[1] if len(segments) > 1 else data["slug"]

        discovered_at = (
            now - timedelta(minutes=data["minutes_ago"])
            if data.get("minutes_ago")
            else now - timedelta(days=data["days_ago"], hours=index % 9)
        )
        release_date = _parse_date(data["release_date"])
        last_activity = _parse_date(data["last_activity"])
        verified_at = now - timedelta(hours=2 + (index % 18))
        license_checked_at = now - timedelta(days=1 + (index % 4))

        application = Application(
            name=data["name"],
            slug=data["slug"],
            short_description=data["short"],
            description=data["description"],
            repository_url=repo_url,
            repository_owner=owner,
            repository_name=repo_name,
            website_url=data["website"],
            download_url=data["download"],
            docs_url=data["docs"],
            category=categories[data["category"]],
            license=licenses[data["license"]],
            latest_version=data["version"],
            release_date=release_date,
            last_activity=last_activity,
            health_status=data["health"],
            verification_status="published",
            verification_note=(
                "Initial curated listing. License, repository, official links, and basic project "
                "health were reviewed by FreeVault before publication."
            ),
            license_evidence=data.get(
                "license_evidence",
                "SPDX license metadata and the project's official licensing information were reviewed by FreeVault. "
                "This check does not cover every dependency, bundled asset, or hosted service.",
            ),
            software_types=data["types"],
            features=data["features"],
            limitations=data["limitations"],
            install_instructions=data["install"],
            stars=data["stars"],
            forks=data.get("forks", 0),
            open_issues=data.get("open_issues", 0),
            is_featured=data["featured"],
            is_archived=False,
            website_ok=True,
            source=data.get("source", "github"),
            discovered_at=discovered_at,
            last_checked=verified_at,
            last_link_check=verified_at,
            license_checked_at=license_checked_at,
        )
        application.platforms = [platforms[name] for name in data["platforms"]]
        application.tags = [tags[slugify(tag_name)] for tag_name in data["tags"]]
        db.add(application)
        db.flush()

        db.add(
            Release(
                application_id=application.id,
                version=data["version"],
                release_url=data.get("release_url") or data["download"],
                published_at=release_date,
                notes=None,
                fetched_at=verified_at,
            )
        )
        db.add(
            AuditLog(
                application_id=application.id,
                check_type="initial_review",
                result="published",
                details=json.dumps(
                    {
                        "license": data["license"],
                        "source": repo_url,
                        "platforms": data["platforms"],
                    }
                ),
                checked_at=discovered_at,
            )
        )
        db.add(
            AuditLog(
                application_id=application.id,
                check_type="license_check",
                result="eligible",
                details=json.dumps({"spdx_id": data["license"]}),
                checked_at=license_checked_at,
            )
        )
        created += 1

    for data in QUARANTINED_APPS:
        existing = db.scalar(select(Application).where(Application.slug == data["slug"]))
        if existing is not None:
            skipped += 1
            continue

        repo_url = data["repo"].rstrip("/")
        parsed = parse_github_url(repo_url)
        if parsed:
            owner, repo_name = parsed
        else:
            owner, repo_name = "official", data["slug"]

        discovered_at = (
            now - timedelta(minutes=data["minutes_ago"])
            if data.get("minutes_ago")
            else now
        )
        release_date = _parse_date(data["release_date"])
        last_activity = _parse_date(data["last_activity"])
        verified_at = now - timedelta(hours=2)
        license_checked_at = now - timedelta(days=1)

        application = Application(
            name=data["name"],
            slug=data["slug"],
            short_description=data["short"],
            description=data["description"],
            repository_url=repo_url,
            repository_owner=owner,
            repository_name=repo_name,
            website_url=data["website"],
            download_url=data["download"],
            docs_url=data["docs"],
            category=categories[data["category"]],
            license=licenses[data["license"]],
            latest_version=data["version"],
            release_date=release_date,
            last_activity=last_activity,
            health_status=data["health"],
            verification_status="quarantined",
            verification_note=data.get(
                "verification_note",
                "Held in quarantine pending manual license review.",
            ),
            license_evidence=data.get("license_evidence"),
            software_types=data["types"],
            features=data["features"],
            limitations=data["limitations"],
            install_instructions=data["install"],
            stars=data["stars"],
            forks=data.get("forks", 0),
            open_issues=data.get("open_issues", 0),
            is_featured=False,
            is_archived=False,
            website_ok=True,
            source="github",
            discovered_at=discovered_at,
            last_checked=verified_at,
            last_link_check=verified_at,
            license_checked_at=license_checked_at,
        )
        application.platforms = [platforms[name] for name in data["platforms"]]
        application.tags = [tags[slugify(tag_name)] for tag_name in data["tags"]]
        db.add(application)
        db.flush()

        db.add(
            Release(
                application_id=application.id,
                version=data["version"],
                release_url=data.get("release_url") or data["download"],
                published_at=release_date,
                notes=None,
                fetched_at=verified_at,
            )
        )
        db.add(
            AuditLog(
                application_id=application.id,
                check_type="initial_review",
                result="quarantined",
                details=json.dumps(
                    {
                        "license": data["license"],
                        "source": repo_url,
                        "platforms": data["platforms"],
                        "reason": "License is not on FreeVault's reviewed OSI-approved allowlist.",
                    }
                ),
                checked_at=discovered_at,
            )
        )
        db.add(
            AuditLog(
                application_id=application.id,
                check_type="license_check",
                result="quarantine",
                details=json.dumps({"spdx_id": data["license"], "allowed": False}),
                checked_at=license_checked_at,
            )
        )
        created += 1

    db.commit()
    return {
        "created": created,
        "skipped": skipped,
        "categories": len(categories),
        "platforms": len(platforms),
        "licenses": len(licenses),
        "tags": len(tags),
    }
