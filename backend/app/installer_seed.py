"""Curated, pre-verified installer mirrors.

Application data lives in Cloudflare D1, and mirrored builds discovered at
runtime would not be present on a fresh local or preview database. The approved
records in ``installer_seed.json`` are seeded on startup to keep installs
available across fresh databases. Each entry was downloaded from the project's
official GitHub release,
hashed, uploaded to the FreeVault mirror release, and re-verified against
GitHub's published digest.

Only builds whose license permits verbatim redistribution belong here. Runtime
discovery still creates ``pending`` records that require explicit approval.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Application, InstallerAsset
from .services.installers import resolve_license_policy

SEED_FILE = Path(__file__).with_name("installer_seed.json")


def _verified_at(value: str | None) -> datetime:
    if value:
        try:
            parsed = datetime.fromisoformat(value.replace("Z", "+00:00"))
        except ValueError:
            parsed = None
        if parsed is not None:
            if parsed.tzinfo is None:
                parsed = parsed.replace(tzinfo=timezone.utc)
            return parsed
    return datetime(2026, 12, 14, tzinfo=timezone.utc)


def load_curated_installers() -> list[dict]:
    with SEED_FILE.open(encoding="utf-8") as handle:
        return json.load(handle)


CURATED_INSTALLERS: list[dict] = load_curated_installers()


def seed_installers(db: Session) -> dict[str, int]:
    """Create curated installer records when they are missing. Idempotent."""

    created = 0
    existing = 0
    skipped = 0

    for item in CURATED_INSTALLERS:
        application = db.scalar(
            select(Application).where(Application.slug == item["slug"])
        )
        if application is None:
            skipped += 1
            continue

        spdx_id = application.license.spdx_id if application.license else None
        policy, _reason = resolve_license_policy(spdx_id)
        if policy != "mirror-allowed":
            skipped += 1
            continue

        record = db.scalar(
            select(InstallerAsset).where(
                InstallerAsset.application_id == application.id,
                InstallerAsset.platform == item["platform"],
                InstallerAsset.architecture == item["architecture"],
                InstallerAsset.version == item["version"],
            )
        )
        if record is not None:
            existing += 1
            continue

        db.add(
            InstallerAsset(
                application_id=application.id,
                platform=item["platform"],
                architecture=item["architecture"],
                version=item["version"],
                file_name=item["file_name"],
                official_url=item["official_url"],
                mirror_url=item["mirror_url"],
                storage=item.get("storage") or "github",
                release_tag=item["release_tag"],
                size_bytes=item["size_bytes"],
                sha256=item["sha256"],
                content_type=item.get("content_type") or "application/octet-stream",
                license_policy=policy,
                redistribution_approved=True,
                status="available",
                verified_at=_verified_at(item.get("verified_at")),
                notes=(
                    "Curated mirror: downloaded from the official GitHub release, "
                    "SHA-256 verified against the published digest, and re-checked "
                    "after upload."
                ),
            )
        )
        created += 1

    db.commit()
    return {"created": created, "existing": existing, "skipped": skipped}
