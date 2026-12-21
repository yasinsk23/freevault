"""Static catalog of direct publisher download links.

Not every project attaches installers to its GitHub releases, and FreeVault may
not be allowed (or able) to mirror every file it finds. For those cases we can
still link straight to the publisher's own release asset. These entries are
generated from GitHub release metadata: they are never hosted or modified by
FreeVault, so they do not need redistribution approval. The loader validates
each URL and extension before it is exposed through the public API.

Refresh the catalog with ``scripts/build_direct_downloads.py`` when projects
publish new releases.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from urllib.parse import urlparse

from .models import Application

CATALOG_FILE = Path(__file__).with_name("direct_downloads.json")

SOURCE_EXTENSIONS = (".zip", ".tar.gz", ".tgz", ".tar.xz", ".tar.bz2", ".7z")

PLATFORM_EXTENSIONS: dict[str, tuple[str, ...]] = {
    "windows": (".exe", ".msi", ".msix", ".msixbundle", ".zip", ".7z"),
    "macos": (".dmg", ".pkg", ".zip", ".tar.gz", ".tgz", ".tar.xz", ".7z"),
    "linux": (
        ".appimage",
        ".deb",
        ".rpm",
        ".zip",
        ".tar.gz",
        ".tgz",
        ".tar.xz",
        ".7z",
    ),
    "android": (".apk",),
    "source": SOURCE_EXTENSIONS,
}

PLATFORM_ORDER = ("windows", "android", "macos", "linux")


@lru_cache(maxsize=1)
def _catalog() -> dict[str, list[dict]]:
    try:
        raw = json.loads(CATALOG_FILE.read_text(encoding="utf-8"))
    except (FileNotFoundError, ValueError):
        return {}

    catalog: dict[str, list[dict]] = {}
    for slug, items in raw.items():
        if not isinstance(items, list):
            continue
        valid: list[dict] = []
        for item in items:
            if not isinstance(item, dict):
                continue
            platform = str(item.get("platform") or "").lower()
            extensions = PLATFORM_EXTENSIONS.get(platform)
            url = str(item.get("url") or "").strip()
            if not extensions or not url.startswith("https://"):
                continue
            if not any(
                urlparse(url).path.lower().endswith(suffix) for suffix in extensions
            ):
                continue
            entry = {
                "platform": platform,
                "architecture": item.get("architecture") or "universal",
                "version": str(item.get("version") or ""),
                "file_name": item.get("file_name") or url.rsplit("/", 1)[-1],
                "size_bytes": item.get("size_bytes"),
                "sha256": item.get("sha256"),
                "url": url,
                "release_url": item.get("release_url"),
                "source": item.get("source"),
                "artifact": item.get("artifact"),
            }
            if item.get("variant"):
                entry["variant"] = str(item["variant"])
            valid.append(entry)
        if valid:
            valid.sort(
                key=lambda entry: (
                    PLATFORM_ORDER.index(entry["platform"])
                    if entry["platform"] in PLATFORM_ORDER
                    else len(PLATFORM_ORDER)
                )
            )
            catalog[slug] = valid
    return catalog


def direct_downloads_for(application: Application) -> list[dict]:
    """Return validated publisher download links for one application."""

    return list(_catalog().get(application.slug, []))
