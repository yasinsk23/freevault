"""Curated, pre-verified installer mirrors.

Render's free plan recreates its SQLite database on every restart, so mirrored
builds discovered at runtime would disappear. These records are seeded on
startup to keep approved installs available across deploys. Each entry was
downloaded from the project's official GitHub release, hashed, uploaded to the
FreeVault mirror release, and re-verified against GitHub's published digest.

Only builds whose license permits verbatim redistribution belong here. Runtime
discovery still creates ``pending`` records that require explicit approval.
"""

from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from .models import Application, InstallerAsset
from .services.installers import resolve_license_policy

VERIFIED_AT = datetime(2026, 12, 14, tzinfo=timezone.utc)

CURATED_INSTALLERS: list[dict] = [
    {
        "slug": "rufus",
        "platform": "windows",
        "architecture": "universal",
        "version": "v4.16",
        "file_name": "rufus-4.16.exe",
        "official_url": "https://github.com/pbatard/rufus/releases/download/v4.16/rufus-4.16.exe",
        "mirror_url": "https://github.com/yasinsk23/freevault/releases/download/mirror-rufus-v4.16-windows-universal/rufus-4.16.exe",
        "storage": "github",
        "release_tag": "mirror-rufus-v4.16-windows-universal",
        "size_bytes": 1985016,
        "sha256": "8351a56c134aa6dd26a930d702cc3fd57f11ef90b17e55a8de960d5a73d46cfc",
        "content_type": "application/vnd.microsoft.portable-executable",
    },
    {
        "slug": "mpc-hc",
        "platform": "windows",
        "architecture": "x64",
        "version": "2.8.6",
        "file_name": "MPC-HC.2.8.6.x64.exe",
        "official_url": "https://github.com/clsid2/mpc-hc/releases/download/2.8.6/MPC-HC.2.8.6.x64.exe",
        "mirror_url": "https://github.com/yasinsk23/freevault/releases/download/mirror-mpc-hc-2.8.6-windows-x64/MPC-HC.2.8.6.x64.exe",
        "storage": "github",
        "release_tag": "mirror-mpc-hc-2.8.6-windows-x64",
        "size_bytes": 23252631,
        "sha256": "12163aeec51d62f8a2fa24abea08ff4fa38b4030bcf558241953d944594f25a9",
        "content_type": "application/vnd.microsoft.portable-executable",
    },
    {
        "slug": "handbrake",
        "platform": "windows",
        "architecture": "x64",
        "version": "1.11.2",
        "file_name": "HandBrake-1.11.2-x86_64-Win_GUI.exe",
        "official_url": "https://github.com/HandBrake/HandBrake/releases/download/1.11.2/HandBrake-1.11.2-x86_64-Win_GUI.exe",
        "mirror_url": "https://github.com/yasinsk23/freevault/releases/download/mirror-handbrake-1.11.2-windows-x64/HandBrake-1.11.2-x86_64-Win_GUI.exe",
        "storage": "github",
        "release_tag": "mirror-handbrake-1.11.2-windows-x64",
        "size_bytes": 25331264,
        "sha256": "6becb8e5a041941d5f2fd6fe83c66fc15b2b16190e2e79f5ad47eb4cd18df8cd",
        "content_type": "application/vnd.microsoft.portable-executable",
    },
    {
        "slug": "keepassxc",
        "platform": "windows",
        "architecture": "x64",
        "version": "2.8.0",
        "file_name": "KeePassXC-2.8.0-x64.msi",
        "official_url": "https://github.com/keepassxreboot/keepassxc/releases/download/2.8.0/KeePassXC-2.8.0-x64.msi",
        "mirror_url": "https://github.com/yasinsk23/freevault/releases/download/mirror-keepassxc-2.8.0-windows-x64/KeePassXC-2.8.0-x64.msi",
        "storage": "github",
        "release_tag": "mirror-keepassxc-2.8.0-windows-x64",
        "size_bytes": 69419008,
        "sha256": "4f105af5ba780428718c8be5614cf95deceed5cb3b474a9bd624c5df81cec6e5",
        "content_type": "application/x-msi",
    },
    {
        "slug": "audacity",
        "platform": "windows",
        "architecture": "x64",
        "version": "Audacity-4.0.2",
        "file_name": "audacity-win-4.0.2-x86_64.msi",
        "official_url": "https://github.com/audacity/audacity/releases/download/Audacity-4.0.2/audacity-win-4.0.2-x86_64.msi",
        "mirror_url": "https://github.com/yasinsk23/freevault/releases/download/mirror-audacity-Audacity-4.0.2-windows-x64/audacity-win-4.0.2-x86_64.msi",
        "storage": "github",
        "release_tag": "mirror-audacity-Audacity-4.0.2-windows-x64",
        "size_bytes": 49823744,
        "sha256": "ff6cad670befee96fee563056965fa5e17bfa8c7ea3aba10c461c18799409e22",
        "content_type": "application/x-msi",
    },
    {
        "slug": "obs-studio",
        "platform": "windows",
        "architecture": "x64",
        "version": "33.0.3",
        "file_name": "OBS-Studio-33.0.3-Windows-x64-Installer.exe",
        "official_url": "https://github.com/obsproject/obs-studio/releases/download/33.0.3/OBS-Studio-33.0.3-Windows-x64-Installer.exe",
        "mirror_url": "https://github.com/yasinsk23/freevault/releases/download/mirror-obs-studio-33.0.3-windows-x64/OBS-Studio-33.0.3-Windows-x64-Installer.exe",
        "storage": "github",
        "release_tag": "mirror-obs-studio-33.0.3-windows-x64",
        "size_bytes": 193809816,
        "sha256": "700be33c01468c2a1e43820bbcc49ba914f570f0f82250022bb680fba43b2a67",
        "content_type": "application/vnd.microsoft.portable-executable",
    },
    {
        "slug": "qbittorrent",
        "platform": "windows",
        "architecture": "x64",
        "version": "release-5.3.1",
        "file_name": "qbittorrent_5.3.1_lt12_x64_setup.exe",
        "official_url": "https://github.com/qbittorrent/qBittorrent/releases/download/release-5.3.1/qbittorrent_5.3.1_lt12_x64_setup.exe",
        "mirror_url": "https://github.com/yasinsk23/freevault/releases/download/mirror-qbittorrent-release-5.3.1-windows-x64/qbittorrent_5.3.1_lt12_x64_setup.exe",
        "storage": "github",
        "release_tag": "mirror-qbittorrent-release-5.3.1-windows-x64",
        "size_bytes": 43732690,
        "sha256": "d346156630550bb8eabd6a587302a7aca2811d1927c5b554293f3c48704b191e",
        "content_type": "application/vnd.microsoft.portable-executable",
    },
]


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
                storage=item["storage"],
                release_tag=item["release_tag"],
                size_bytes=item["size_bytes"],
                sha256=item["sha256"],
                content_type=item["content_type"],
                license_policy=policy,
                redistribution_approved=True,
                status="available",
                verified_at=VERIFIED_AT,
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
