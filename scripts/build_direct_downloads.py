"""Regenerate ``backend/app/direct_downloads.json``.

For every published application, FreeVault inspects its GitHub releases and
records the best publisher-hosted asset per platform. Native installers are
preferred; when a platform only ships an archive, a platform-specific archive
is used as a fallback. Nothing is downloaded or re-hosted: these are direct
links to the publisher's own release assets.

Run from the repository root (with the backend importable):

    python scripts/build_direct_downloads.py
"""

from __future__ import annotations

import asyncio
import json
import re
import sys
import time
from collections import Counter
from pathlib import Path
from typing import Any

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.database import SessionLocal, init_db  # noqa: E402
from app.integrations.github import GitHubClient, GitHubError  # noqa: E402
from app.models import Application  # noqa: E402
from app.services.mirroring import (  # noqa: E402
    detect_architecture,
    select_installer_asset,
)
from app.utils import parse_github_url  # noqa: E402

PLATFORMS = ("windows", "macos", "linux", "android")
NATIVE_EXTENSIONS = {
    "windows": (".exe", ".msi"),
    "macos": (".dmg", ".pkg"),
    "linux": (".appimage", ".deb", ".rpm"),
    "android": (".apk"),
}
ARCHIVE_SUFFIXES = (".zip", ".tar.gz", ".tgz", ".7z")
METADATA_TOKENS = (
    "mapping",
    "plugin",
    "symbols",
    "debug",
    "pdb",
    "checksum",
    "sha256",
    "source",
    "src.",
    "test",
    "nupkg",
    "signatures",
    "packages-builds",
)
PREVIEW_TOKENS = ("beta", "nightly", "canary", "alpha")
WINDOWS_RE = re.compile(r"(?<![a-z])win(?:32|64|dows)?(?![a-z])|win-(?:x64|x86|arm64)")
PLATFORM_TOKENS = {
    "windows": (),
    "macos": ("darwin", "macos", "osx", "mac-", "mac_", "mac."),
    "linux": ("linux", "ubuntu", "fedora"),
    "android": (),
}
OUT = ROOT / "backend" / "app" / "direct_downloads.json"


def matches_platform(name: str, platform: str) -> bool:
    if platform == "windows":
        return bool(WINDOWS_RE.search(name))
    return any(token in name for token in PLATFORM_TOKENS[platform])


def conflicting_platform(name: str, platform: str) -> bool:
    for other in ("windows", "macos", "linux", "android"):
        if other == platform:
            continue
        if matches_platform(name, other):
            return True
    return False



def catalog_link(app: Application) -> str | None:
    """Use a catalog download URL only when it already points at a file."""

    url = (app.download_url or "").strip()
    if not url.startswith("https://"):
        return None
    path = url.split("?", 1)[0].lower()
    if any(path.endswith(suffix) for suffixes in NATIVE_EXTENSIONS.values() for suffix in suffixes):
        return url
    return None


def archive_candidate(
    app: Application, release: dict[str, Any], platform: str
) -> tuple[int, dict] | None:
    """Pick an archive build for platforms without a native installer."""

    app_platforms = [item.name.lower() for item in app.platforms]
    best: tuple[int, dict] | None = None
    for asset in release.get("assets") or []:
        name = asset.get("name") or ""
        lowered = name.lower()
        if not name or not asset.get("download_url"):
            continue
        if not lowered.endswith(ARCHIVE_SUFFIXES):
            continue
        if any(token in lowered for token in METADATA_TOKENS + PREVIEW_TOKENS):
            continue
        if platform != "android" and "android" in lowered:
            continue
        if conflicting_platform(lowered, platform):
            continue
        platform_specific = matches_platform(lowered, platform)
        if platform_specific:
            score = 20
        elif len(app_platforms) == 1 and app_platforms[0] == platform:
            score = 12
        else:
            continue
        architecture = detect_architecture(name)
        if architecture == "x64":
            score += 7
        elif architecture:
            score += 3
        else:
            score += 4
        if "portable" in lowered or "setup" in lowered or "install" in lowered:
            score += 1
        if best is None or score > best[0]:
            best = (
                score,
                {
                    "platform": platform,
                    "architecture": architecture or "universal",
                    "version": str(release.get("version") or "")[:100],
                    "file_name": name,
                    "size_bytes": asset.get("size"),
                    "sha256": None,
                    "url": asset["download_url"],
                    "release_url": release.get("url"),
                },
            )
    return best


PLATFORM_ALIASES = {"mac": "macos", "osx": "macos", "win": "windows"}


def target_platforms(app: Application) -> list[str]:
    names = {
        PLATFORM_ALIASES.get((item.name or "").strip().lower(), (item.name or "").strip().lower())
        for item in app.platforms
    }
    return [platform for platform in PLATFORMS if platform in names]


def digest_of(asset: dict) -> str | None:
    digest = (asset.get("digest") or "").lower()
    return digest[7:] if digest.startswith("sha256:") else None


async def main() -> None:
    init_db()
    db = SessionLocal()
    data: dict[str, list[dict]] = {}
    errors: list[tuple[str, str]] = []
    counts = Counter()
    started = time.monotonic()
    try:
        apps = (
            db.query(Application)
            .filter(Application.verification_status == "published")
            .order_by(Application.id)
            .all()
        )
        async with GitHubClient() as github:
            for index, app in enumerate(apps, start=1):
                parsed = parse_github_url(app.repository_url)
                entries: list[dict] = []
                if parsed is not None:
                    owner, repo = parsed
                    try:
                        releases = await github.get_releases(owner, repo)
                    except GitHubError as exc:
                        releases = []
                        errors.append((app.slug, str(exc)))
                    usable = [
                        release
                        for release in releases
                        if not release.get("draft") and not release.get("prerelease")
                    ]
                    usable.sort(
                        key=lambda item: item.get("published_at") or 0, reverse=True
                    )
                    for platform in target_platforms(app):
                        selected = None
                        for release in usable:
                            if not release.get("version"):
                                continue
                            selected = select_installer_asset(release, platform, None)
                            if selected is not None:
                                asset = selected.asset
                                entries.append(
                                    {
                                        "platform": platform,
                                        "architecture": selected.architecture
                                        or "universal",
                                        "version": str(release["version"])[:100],
                                        "file_name": asset["name"],
                                        "size_bytes": asset.get("size"),
                                        "sha256": digest_of(asset),
                                        "url": asset["download_url"],
                                        "release_url": release.get("url"),
                                    }
                                )
                                break
                        if selected is not None or platform == "android":
                            continue
                        best = None
                        for release in usable:
                            if not release.get("version"):
                                continue
                            candidate = archive_candidate(app, release, platform)
                            if candidate and (best is None or candidate[0] > best[0]):
                                best = candidate
                        if best is not None:
                            entries.append(best[1])

                fallback = catalog_link(app)
                if not entries and fallback:
                    for platform_name in app.platforms:
                        platform = (platform_name.name or "").lower()
                        if platform in PLATFORMS:
                            entries.append(
                                {
                                    "platform": platform,
                                    "architecture": "universal",
                                    "version": app.latest_version or "",
                                    "file_name": fallback.rsplit("/", 1)[-1],
                                    "size_bytes": None,
                                    "sha256": None,
                                    "url": fallback,
                                    "release_url": None,
                                }
                            )

                if entries:
                    data[app.slug] = entries
                    counts.update(entry["platform"] for entry in entries)

                if index % 25 == 0:
                    print(
                        f"{index}/{len(apps)} apps, {len(data)} with direct links, "
                        f"{time.monotonic() - started:.0f}s",
                        flush=True,
                    )
    finally:
        db.close()

    OUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(
        json.dumps(
            {
                "apps": len(data),
                "platforms": counts,
                "errors": len(errors),
                "file": str(OUT),
            }
        )
    )


if __name__ == "__main__":
    asyncio.run(main())
