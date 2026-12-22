"""Regenerate ``backend/app/direct_downloads.json``.

For every catalog application, FreeVault inspects its GitHub releases and
records the best publisher-hosted asset per platform. Native installers are
preferred; when a platform only ships an archive, a platform-specific archive
is used as a fallback. A small set of well-known projects ship installers from
their own CDN instead of GitHub, so they are resolved from official download
endpoints. Android apps that are distributed through F-Droid are linked to the
suggested F-Droid build. Applications without a native or official file link
receive a clearly labelled official source archive as a last resort. Nothing
is downloaded or re-hosted: these are direct links to the publisher's (or
F-Droid's) own files.

Every candidate is checked with a HEAD request before it is written, and
failures are dropped, so the catalog never ships an obviously dead link.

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
from urllib.parse import quote, unquote, urlparse

import httpx

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "backend"))

from app.database import SessionLocal, init_db  # noqa: E402
from app.direct_downloads import prune_downloads  # noqa: E402
from app.integrations.github import GitHubClient, GitHubError  # noqa: E402
from app.models import Application  # noqa: E402
from app.services.mirroring import (  # noqa: E402
    detect_architecture,
    select_installer_asset,
)
from app.utils import parse_github_url  # noqa: E402

PLATFORMS = ("windows", "macos", "linux", "android")
SOURCE_PLATFORM = "source"
SOURCE_EXTENSIONS = (".zip", ".tar.gz", ".tgz", ".tar.xz", ".tar.bz2", ".7z")
NATIVE_EXTENSIONS = {
    "windows": (".exe", ".msi", ".msix", ".msixbundle"),
    "macos": (".dmg", ".pkg"),
    "linux": (".appimage", ".deb", ".rpm"),
    "android": (".apk",),
}
ARCHIVE_SUFFIXES = (".zip", ".tar.gz", ".tgz", ".tar.xz", ".7z")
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
CURATED_ANDROID_FILE = Path(__file__).with_name("curated_android_downloads.json")

# Projects whose catalog repository is not the one that publishes installers.
EXTRA_REPOS: dict[str, tuple[str, ...]] = {
    "anki": ("ankidroid/Anki-Android",),
    "bitwarden": ("bitwarden/android",),
    "cryptomator": ("cryptomator/android",),
    "draw-io": ("jgraph/drawio-desktop",),
    "home-assistant": ("home-assistant/android",),
    "jellyfin": ("jellyfin/jellyfin-android",),
    "jitsi-meet": ("jitsi/jitsi-meet-electron",),
    "joplin": ("laurent22/joplin-android",),
    "mattermost": ("mattermost/desktop",),
    "nextcloud": ("nextcloud/android",),
    "rocket-chat": ("RocketChat/Rocket.Chat.Electron", "RocketChat/Rocket.Chat.ReactNative"),
    "t8rin-imagetoolbox": ("T8RIN/ImageToolbox",),
    "thunderbird": ("thunderbird/thunderbird-android",),
    "zulip": ("zulip/zulip-desktop",),
}

# Curated Android builds that carry multiple architectures or variants (such as
# Android TV, Libre, or FOSS). These override the single best APK chosen by
# release_entries so a regeneration keeps every official Android build.
CURATED_ANDROID: dict[str, list[dict]] = json.loads(
    CURATED_ANDROID_FILE.read_text(encoding="utf-8")
)

# Official download endpoints that always serve the current stable build.
STABLE_ENDPOINTS: dict[str, dict[str, str]] = {
    "firefox": {
        "windows": "https://download.mozilla.org/?product=firefox-latest-ssl&os=win64&lang=en-US",
        "macos": "https://download.mozilla.org/?product=firefox-latest-ssl&os=osx&lang=en-US",
        "linux": "https://download.mozilla.org/?product=firefox-latest-ssl&os=linux64&lang=en-US",
    },
    "thunderbird": {
        "windows": "https://download.mozilla.org/?product=thunderbird-latest-ssl&os=win64&lang=en-US",
        "macos": "https://download.mozilla.org/?product=thunderbird-latest-ssl&os=osx&lang=en-US",
        "linux": "https://download.mozilla.org/?product=thunderbird-latest-ssl&os=linux64&lang=en-US",
    },
    "element": {
        "windows": "https://packages.element.io/desktop/install/win32/x64/Element%20Setup.exe",
        "macos": "https://packages.element.io/desktop/install/macos/Element.dmg",
    },
    "signal-desktop": {
        "linux": "https://updates.signal.org/desktop/signal-desktop.AppImage",
    },
    "jami": {
        "windows": "https://dl.jami.net/windows/jami.release.x64.msi",
        "macos": "https://dl.jami.net/mac_osx/jami.dmg",
        "linux": "https://dl.jami.net/ring-manual/ubuntu_24.04/jami-all_amd64.deb",
    },
}

# Architecture for the stable endpoints whose files are not universal.
STABLE_ARCHITECTURES: dict[str, dict[str, str]] = {
    "firefox": {"windows": "x64", "linux": "x64"},
    "thunderbird": {"windows": "x64", "linux": "x64"},
    "element": {"windows": "x64"},
    "signal-desktop": {"linux": "x64"},
    "jami": {"windows": "x64", "linux": "x64"},
}

# Android apps whose publisher build is distributed through F-Droid.
FDROID_PACKAGES: dict[str, str] = {
    "antennapod": "de.danoeh.antennapod",
    "briar": "org.briarproject.briar.android",
    "element": "im.vector.app",
    "exodus-privacy": "org.eu.exodus_privacy.exodusprivacy",
    "jami": "cx.ring",
    "jitsi-meet": "org.jitsi.meet",
    "kde-connect": "org.kde.kdeconnect_tp",
    "osmand": "net.osmand.plus",
    "standard-notes": "com.standardnotes",
    "zulip": "com.zulipmobile",
}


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


def release_entries(app: Application, releases: list[dict]) -> dict[str, dict]:
    """Collapse one repository's releases into one best build per platform."""

    usable = [
        release
        for release in releases
        if not release.get("draft") and not release.get("prerelease")
    ]
    usable.sort(key=lambda item: item.get("published_at") or 0, reverse=True)

    entries: dict[str, dict] = {}
    platforms = target_platforms(app)
    # Many desktop projects also publish an Android APK without listing Android
    # as a catalog platform. Always inspect releases for one so as many apps as
    # possible offer a direct .apk download.
    if "android" not in platforms:
        platforms.append("android")
    for platform in platforms:
        selected = None
        for release in usable:
            if not release.get("version"):
                continue
            selected = select_installer_asset(release, platform, None)
            if selected is not None:
                asset = selected.asset
                entries[platform] = {
                    "platform": platform,
                    "architecture": selected.architecture or "universal",
                    "version": str(release["version"])[:100],
                    "file_name": asset["name"],
                    "size_bytes": asset.get("size"),
                    "sha256": digest_of(asset),
                    "url": asset["download_url"],
                    "release_url": release.get("url"),
                }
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
            entries[platform] = best[1]
    return entries


def version_tuple(value: str) -> tuple[int, ...]:
    return tuple(int(part) for part in re.findall(r"\d+", value)) or (0,)


def entry(
    app: Application,
    platform: str,
    url: str,
    *,
    version: str = "",
    architecture: str = "universal",
    file_name: str | None = None,
    source: str | None = None,
    artifact: str | None = None,
    release_url: str | None = None,
) -> dict:
    return {
        "platform": platform,
        "architecture": architecture,
        "version": version[:100],
        "file_name": file_name or unquote(urlparse(url).path.rsplit("/", 1)[-1]),
        "size_bytes": None,
        "sha256": None,
        "url": url,
        "release_url": release_url or app.download_url,
        "source": source,
        "artifact": artifact,
    }


def source_archive_entry(
    app: Application,
    owner: str,
    repo: str,
    releases: list[dict],
    *,
    repo_url: str | None = None,
    default_branch: str | None = None,
) -> dict | None:
    """Build a link to the publisher's official source archive.

    Some catalog entries are web applications, libraries, or tools that only
    publish source code. The source snapshot is still a real, publisher-hosted
    artifact, so exposing it keeps every application useful without pretending
    that a source archive is a platform installer.
    """

    usable = [
        release
        for release in releases
        if not release.get("draft") and release.get("version")
    ]
    usable.sort(
        key=lambda item: (
            bool(item.get("prerelease")),
            -(item.get("published_at") or 0).timestamp()
            if hasattr(item.get("published_at"), "timestamp")
            else 0,
        )
    )
    if usable:
        release = usable[0]
        tag = str(release["version"])
        safe_tag = re.sub(r"[^A-Za-z0-9._-]+", "-", tag).strip(".-") or "source"
        url = (
            f"https://github.com/{owner}/{repo}/archive/refs/tags/"
            f"{quote(tag, safe='/')}.zip"
        )
        return entry(
            app,
            SOURCE_PLATFORM,
            url,
            version=tag,
            file_name=f"{repo}-{safe_tag}.zip",
            source="GitHub source archive",
            artifact="source",
            release_url=release.get("url") or repo_url,
        )

    if default_branch:
        branch = default_branch
        url = (
            f"https://github.com/{owner}/{repo}/archive/refs/heads/"
            f"{quote(branch, safe='/')}.zip"
        )
        return entry(
            app,
            SOURCE_PLATFORM,
            url,
            version=app.latest_version or "",
            file_name=f"{repo}-{re.sub(r'[^A-Za-z0-9._-]+', '-', branch)}.zip",
            source="GitHub source archive",
            artifact="source",
            release_url=repo_url,
        )
    return None


def clean_version(value: str | None) -> str:
    version = (value or "").strip()
    version = re.sub(r"^[vV]", "", version)
    return version


async def directory_links(client: httpx.AsyncClient, url: str) -> list[str]:
    try:
        response = await client.get(url)
    except httpx.HTTPError:
        return []
    if response.status_code != 200:
        return []
    return sorted(set(re.findall(r'href="([^"]+)"', response.text)))


async def newest_kde_dir(client: httpx.AsyncClient, root: str) -> str | None:
    links = await directory_links(client, root)
    directories = [
        link.rstrip("/")
        for link in links
        if link.endswith("/") and re.fullmatch(r"\d+(?:\.\d+)+/?", link)
    ]
    if not directories:
        return None
    return max(directories, key=version_tuple)


async def official_entries(
    client: httpx.AsyncClient, app: Application
) -> list[dict]:
    """Resolve installers from the publisher's own download infrastructure."""

    entries: list[dict] = []
    version = clean_version(app.latest_version)
    slug = app.slug

    for platform, url in STABLE_ENDPOINTS.get(slug, {}).items():
        # Some catalog versions are labels such as "Rolling release"; only
        # show a version when it is a real upstream number.
        label = version if re.fullmatch(r"\d+(?:\.\d+)*", version) else ""
        entries.append(
            entry(
                app,
                platform,
                url,
                version=label,
                architecture=STABLE_ARCHITECTURES.get(slug, {}).get(
                    platform, "universal"
                ),
            )
        )

    if slug == "gimp" and version:
        major_minor = ".".join(version.split(".")[:2])
        entries.extend(
            [
                entry(
                    app,
                    "windows",
                    f"https://download.gimp.org/gimp/v{major_minor}/windows/gimp-{version}-setup.exe",
                    version=version,
                    architecture="x64",
                ),
                entry(
                    app,
                    "macos",
                    f"https://download.gimp.org/gimp/v{major_minor}/macos/gimp-{version}-x86_64.dmg",
                    version=version,
                    architecture="x64",
                ),
            ]
        )

    if slug == "blender" and version:
        major_minor = ".".join(version.split(".")[:2])
        base = f"https://download.blender.org/release/Blender{major_minor}"
        entries.extend(
            [
                entry(
                    app,
                    "windows",
                    f"{base}/blender-{version}-windows-x64.msi",
                    version=version,
                    architecture="x64",
                ),
                entry(
                    app,
                    "macos",
                    f"{base}/blender-{version}-macos-arm64.dmg",
                    version=version,
                    architecture="arm64",
                ),
                entry(
                    app,
                    "linux",
                    f"{base}/blender-{version}-linux-x64.tar.xz",
                    version=version,
                    architecture="x64",
                ),
            ]
        )

    if slug == "signal-desktop" and version:
        entries.extend(
            [
                entry(
                    app,
                    "windows",
                    f"https://updates.signal.org/desktop/signal-desktop-win-{version}.exe",
                    version=version,
                    architecture="x64",
                ),
                entry(
                    app,
                    "macos",
                    f"https://updates.signal.org/desktop/signal-desktop-mac-universal-{version}.dmg",
                    version=version,
                ),
            ]
        )

    if slug == "sumatrapdf" and version:
        release = version[:-3] if version.endswith("rel") else version
        entries.append(
            entry(
                app,
                "windows",
                f"https://www.sumatrapdfreader.org/dl/rel/{release}/SumatraPDF-{release}-64-install.exe",
                version=release,
                architecture="x64",
            )
        )

    if slug == "jellyfin" and version:
        base = f"https://repo.jellyfin.org/files/server"
        entries.extend(
            [
                entry(
                    app,
                    "windows",
                    f"{base}/windows/stable/v{version}/amd64/jellyfin_{version}_windows-x64.exe",
                    version=version,
                    architecture="x64",
                ),
                entry(
                    app,
                    "macos",
                    f"{base}/macos/stable/v{version}/amd64/jellyfin_{version}-amd64.dmg",
                    version=version,
                    architecture="x64",
                ),
                entry(
                    app,
                    "linux",
                    f"{base}/linux/stable/v{version}/amd64/jellyfin_{version}-amd64.tar.xz",
                    version=version,
                    architecture="x64",
                ),
            ]
        )

    if slug == "krita":
        directory = await newest_kde_dir(client, "https://download.kde.org/stable/krita/")
        if directory:
            root = f"https://download.kde.org/stable/krita/{directory}/"
            for name in await directory_links(client, root):
                lowered = name.lower()
                if lowered.endswith("-setup.exe") and "x64" in lowered:
                    entries.append(
                        entry(
                            app,
                            "windows",
                            root + name,
                            version=directory,
                            architecture="x64",
                        )
                    )
                elif lowered.endswith("-signed.dmg"):
                    entries.append(
                        entry(
                            app,
                            "macos",
                            root + name,
                            version=directory,
                        )
                    )
                elif lowered.endswith("x86_64.appimage"):
                    entries.append(
                        entry(
                            app,
                            "linux",
                            root + name,
                            version=directory,
                            architecture="x64",
                        )
                    )

    if slug == "kdenlive":
        directory = await newest_kde_dir(client, "https://download.kde.org/stable/kdenlive/")
        if directory:
            root = f"https://download.kde.org/stable/kdenlive/{directory}/"
            for platform, folder, matcher in (
                ("windows", "windows/", lambda name: name.endswith(".exe") and "standalone" not in name),
                ("macos", "macOS/", lambda name: name.endswith("-x86_64.dmg")),
                ("linux", "linux/", lambda name: name.endswith("x86_64.AppImage")),
            ):
                for name in await directory_links(client, root + folder):
                    if matcher(name):
                        entries.append(
                            entry(
                                app,
                                platform,
                                root + folder + name,
                                version=directory,
                                architecture="x64",
                            )
                        )
                        break

    if slug == "kiwix":
        root = "https://download.kiwix.org/release/kiwix-desktop/"
        links = await directory_links(client, root)
        windows = [name for name in links if re.fullmatch(r"kiwix-desktop_windows_x64_[\d.]+\.zip", name)]
        linux = [name for name in links if re.fullmatch(r"kiwix-desktop_x86_64_[\d.]+\.appimage", name)]
        if windows:
            name = max(windows, key=version_tuple)
            entries.append(
                entry(
                    app,
                    "windows",
                    root + name,
                    version=re.search(r"_([\d.]+)\.zip$", name).group(1),
                    architecture="x64",
                )
            )
        if linux:
            name = max(linux, key=version_tuple)
            entries.append(
                entry(
                    app,
                    "linux",
                    root + name,
                    version=re.search(r"_([\d.]+)\.appimage$", name).group(1),
                    architecture="x64",
                )
            )

    if slug == "wireshark":
        response = await client.get("https://www.wireshark.org/download.html")
        if response.status_code == 200:
            stable = [
                version_tuple(name)
                for name in re.findall(r"Wireshark-(\d+\.\d+\.\d+)-(?:x64|arm64)\.exe", response.text)
                if name.startswith("4.")
            ]
            if stable:
                release = ".".join(str(part) for part in max(stable))
                entries.extend(
                    [
                        entry(
                            app,
                            "windows",
                            f"https://2.na.dl.wireshark.org/win64/Wireshark-{release}-x64.exe",
                            version=release,
                            architecture="x64",
                        ),
                        entry(
                            app,
                            "macos",
                            f"https://2.na.dl.wireshark.org/osx/Wireshark%20{release}.dmg",
                            version=release,
                        ),
                    ]
                )

    if slug == "libreoffice":
        links = await directory_links(
            client, "https://download.documentfoundation.org/libreoffice/stable/"
        )
        versions = sorted(
            {
                link.strip("/")
                for link in links
                if re.fullmatch(r"\d+(?:\.\d+)+/?", link)
            },
            key=version_tuple,
        )
        selected = version if version in versions else (versions[-1] if versions else "")
        if selected:
            base = f"https://download.documentfoundation.org/libreoffice/stable/{selected}"
            entries.extend(
                [
                    entry(
                        app,
                        "windows",
                        f"{base}/win/x86_64/LibreOffice_{selected}_Win_x86-64.msi",
                        version=selected,
                        architecture="x64",
                    ),
                    entry(
                        app,
                        "macos",
                        f"{base}/mac/x86_64/LibreOffice_{selected}_MacOS_x86-64.dmg",
                        version=selected,
                        architecture="x64",
                    ),
                    entry(
                        app,
                        "linux",
                        f"{base}/deb/x86_64/LibreOffice_{selected}_Linux_x86-64_deb.tar.gz",
                        version=selected,
                        architecture="x64",
                    ),
                ]
            )

    if slug == "vlc":
        win_links = await directory_links(client, "https://get.videolan.org/vlc/last/win64/")
        win_exe = sorted(
            {
                name
                for name in win_links
                if re.fullmatch(r"vlc-[\d.]+-win64\.exe", name)
            },
            key=version_tuple,
        )
        if win_exe:
            name = win_exe[-1]
            release = re.search(r"vlc-([\d.]+)-win64\.exe", name).group(1)
            entries.append(
                entry(
                    app,
                    "windows",
                    f"https://get.videolan.org/vlc/last/win64/{name}",
                    version=release,
                    architecture="x64",
                )
            )
        mac_links = await directory_links(
            client, "https://get.videolan.org/vlc/last/macosx/"
        )
        mac_dmg = sorted(
            {
                name
                for name in mac_links
                if re.fullmatch(r"vlc-[\d.]+-(?:universal|intel64|arm64)\.dmg", name)
            },
            key=version_tuple,
        )
        preferred = next((n for n in mac_dmg if n.endswith("-universal.dmg")), None)
        if preferred is None and mac_dmg:
            preferred = max(mac_dmg, key=version_tuple)
        if preferred:
            release = re.search(r"vlc-([\d.]+)-", preferred).group(1)
            entries.append(
                entry(
                    app,
                    "macos",
                    f"https://get.videolan.org/vlc/last/macosx/{preferred}",
                    version=release,
                    architecture="universal" if "universal" in preferred else "x64",
                )
            )
        if version:
            entries.append(
                entry(
                    app,
                    SOURCE_PLATFORM,
                    f"https://download.videolan.org/pub/videolan/vlc/{version}/vlc-{version}.tar.xz",
                    version=version,
                    file_name=f"vlc-{version}.tar.xz",
                    source="VideoLAN source archive",
                    artifact="source",
                )
            )

    if slug == "postgresql" and version:
        entries.append(
            entry(
                app,
                SOURCE_PLATFORM,
                f"https://ftp.postgresql.org/pub/source/v{version}/postgresql-{version}.tar.gz",
                version=version,
                file_name=f"postgresql-{version}.tar.gz",
                source="PostgreSQL source archive",
                artifact="source",
            )
        )

    if slug == "inkscape" and version:
        tag = f"INKSCAPE_{version.replace('.', '_')}"
        entries.append(
            entry(
                app,
                SOURCE_PLATFORM,
                f"https://gitlab.com/inkscape/inkscape/-/archive/{tag}/inkscape-{tag}.tar.gz",
                version=version,
                file_name=f"inkscape-{tag}.tar.gz",
                source="Inkscape source archive",
                artifact="source",
            )
        )

    return entries


async def fdroid_entry(client: httpx.AsyncClient, app: Application) -> dict | None:
    package = FDROID_PACKAGES.get(app.slug)
    if not package:
        return None
    try:
        response = await client.get(f"https://f-droid.org/api/v1/packages/{package}")
    except httpx.HTTPError:
        return None
    if response.status_code != 200:
        return None
    payload = response.json()
    suggested = payload.get("suggestedVersionCode")
    versions = payload.get("packages") or []
    selected = next(
        (item for item in versions if item.get("versionCode") == suggested),
        versions[0] if versions else None,
    )
    if not selected:
        return None
    code = selected["versionCode"]
    return entry(
        app,
        "android",
        f"https://f-droid.org/repo/{package}_{code}.apk",
        version=str(selected.get("versionName") or ""),
        architecture="universal",
        source="F-Droid",
    )


def has_valid_extension(url: str, platform: str) -> bool:
    path = unquote(urlparse(url).path).lower()
    if platform == SOURCE_PLATFORM:
        suffixes = SOURCE_EXTENSIONS
    else:
        suffixes = NATIVE_EXTENSIONS.get(platform, ()) + ARCHIVE_SUFFIXES
    return any(path.endswith(suffix) for suffix in suffixes)


async def verify_entries(
    client: httpx.AsyncClient, data: dict[str, list[dict]]
) -> tuple[dict[str, list[dict]], list[tuple[str, str, str]]]:
    """Keep only links that respond and end in a platform-appropriate file."""

    semaphore = asyncio.Semaphore(10)
    failures: list[tuple[str, str, str]] = []

    async def check(slug: str, item: dict) -> tuple[str, dict, bool]:
        async with semaphore:
            try:
                response = await client.head(item["url"], follow_redirects=True)
            except httpx.HTTPError as exc:
                failures.append((slug, item["url"], type(exc).__name__))
                return slug, item, False
            if not 200 <= response.status_code < 400:
                failures.append((slug, item["url"], str(response.status_code)))
                return slug, item, False
            final_url = str(response.url)
            if has_valid_extension(item["url"], item["platform"]):
                # Keep the stable, human-readable URL. GitHub redirects to an
                # opaque signed storage path whose name has no extension.
                pass
            elif has_valid_extension(final_url, item["platform"]):
                # Generic product endpoints (for example Mozilla's download
                # redirects) are stored as their stable, versioned CDN target.
                item["url"] = final_url
            else:
                failures.append((slug, item["url"], f"bad extension {final_url[-40:]}"))
                return slug, item, False
            if item.get("size_bytes") is None:
                length = response.headers.get("content-length")
                if length and length.isdigit():
                    item["size_bytes"] = int(length)
            if not item.get("file_name"):
                item["file_name"] = unquote(urlparse(final_url).path.rsplit("/", 1)[-1])
            return slug, item, True

    jobs = [
        check(slug, item)
        for slug, items in data.items()
        for item in items
    ]
    results = await asyncio.gather(*jobs)
    verified: dict[str, list[dict]] = {}
    for slug, item, ok in results:
        if ok:
            verified.setdefault(slug, []).append(item)
    return verified, failures


async def main() -> None:
    init_db()
    db = SessionLocal()
    # The local SQLite seed can lag behind catalog entries added in production
    # (for example by discovery). Keep those existing entries instead of
    # dropping them when regenerating from the local database.
    existing_catalog: dict[str, list[dict]] = {}
    if OUT.exists():
        try:
            loaded = json.loads(OUT.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                existing_catalog = loaded
        except ValueError:
            existing_catalog = {}
    data: dict[str, list[dict]] = {}
    source_fallbacks: dict[str, dict] = {}
    errors: list[tuple[str, str]] = []
    counts = Counter()
    started = time.monotonic()
    try:
        apps = db.query(Application).order_by(Application.id).all()
        async with GitHubClient() as github, httpx.AsyncClient(
            follow_redirects=True, timeout=60
        ) as client:
            for index, app in enumerate(apps, start=1):
                entries: dict[str, dict] = {}
                parsed = parse_github_url(app.repository_url)
                if parsed is not None:
                    owner, repo = parsed
                    try:
                        releases = await github.get_releases(owner, repo)
                    except GitHubError as exc:
                        releases = []
                        errors.append((app.slug, str(exc)))
                    entries.update(release_entries(app, releases))

                    source_candidate = source_archive_entry(
                        app, owner, repo, releases
                    )
                    if source_candidate is None:
                        try:
                            repo_payload = await github.get_repository(owner, repo)
                        except GitHubError as exc:
                            repo_payload = None
                            errors.append((app.slug, f"repository: {exc}"))
                        if repo_payload:
                            source_candidate = source_archive_entry(
                                app,
                                owner,
                                repo,
                                releases,
                                repo_url=repo_payload.get("html_url"),
                                default_branch=repo_payload.get("default_branch"),
                            )
                    if source_candidate is not None:
                        source_fallbacks[app.slug] = source_candidate

                missing = [p for p in target_platforms(app) if p not in entries]
                for extra in EXTRA_REPOS.get(app.slug, ()):
                    if not missing:
                        break
                    owner, repo = extra.split("/")
                    try:
                        releases = await github.get_releases(owner, repo)
                    except GitHubError as exc:
                        errors.append((app.slug, f"{extra}: {exc}"))
                        continue
                    extra_entries = release_entries(app, releases)
                    for platform in list(missing):
                        if platform in extra_entries:
                            entries[platform] = extra_entries[platform]
                            missing.remove(platform)

                try:
                    official_items = await official_entries(client, app)
                except httpx.HTTPError as exc:
                    official_items = []
                    errors.append((app.slug, f"official: {type(exc).__name__}"))
                for item in official_items:
                    if item["platform"] not in entries:
                        entries[item["platform"]] = item

                if "android" not in entries:
                    android = await fdroid_entry(client, app)
                    if android is not None:
                        entries["android"] = android

                fallback = catalog_link(app)
                if not entries and fallback:
                    for platform_name in app.platforms:
                        platform = (platform_name.name or "").lower()
                        if platform in PLATFORMS:
                            entries[platform] = entry(
                                app,
                                platform,
                                fallback,
                                version=app.latest_version or "",
                            )

                if not entries and app.slug in source_fallbacks:
                    entries[SOURCE_PLATFORM] = source_fallbacks[app.slug]

                items = list(entries.values())
                curated_android = CURATED_ANDROID.get(app.slug)
                if curated_android:
                    android_items = prune_downloads(
                        [dict(item) for item in curated_android]
                    )
                    items = [
                        item for item in items if item.get("platform") != "android"
                    ] + android_items
                if items:
                    data[app.slug] = items

                if index % 25 == 0:
                    print(
                        f"{index}/{len(apps)} apps, {len(data)} with direct links, "
                        f"{time.monotonic() - started:.0f}s",
                        flush=True,
                    )

            data, failures = await verify_entries(client, data)
            for slug, url, reason in failures:
                errors.append((slug, f"dead link {reason}: {url}"))

            missing_fallbacks = {
                app.slug: [source_fallbacks[app.slug]]
                for app in apps
                if app.slug not in data and app.slug in source_fallbacks
            }
            if missing_fallbacks:
                verified_fallbacks, fallback_failures = await verify_entries(
                    client, missing_fallbacks
                )
                data.update(verified_fallbacks)
                for slug, url, reason in fallback_failures:
                    errors.append((slug, f"dead source link {reason}: {url}"))
    finally:
        db.close()

    local_slugs = {app.slug for app in apps}
    for slug, items in existing_catalog.items():
        if slug not in local_slugs and slug not in data and items:
            data[slug] = prune_downloads(
                [dict(item) for item in items if isinstance(item, dict)]
            )

    for items in data.values():
        counts.update(item["platform"] for item in items)
    OUT.write_text(json.dumps(data, indent=2) + "\n", encoding="utf-8")
    print(
        json.dumps(
            {
                "apps": len(data),
                "links": sum(len(items) for items in data.values()),
                "platforms": counts,
                "errors": len(errors),
                "file": str(OUT),
            }
        )
    )
    if errors:
        print("errors:")
        for slug, reason in errors[:40]:
            print("  ", slug, reason)


if __name__ == "__main__":
    asyncio.run(main())
