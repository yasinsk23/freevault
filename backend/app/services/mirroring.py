"""Automatic installer discovery and mirroring.

Given an application, FreeVault inspects its GitHub releases, picks the most
suitable installer asset for the requested platform, downloads it, verifies the
size and (when GitHub publishes one) the SHA-256 digest, mirrors it through the
configured storage backend, and records the result.

New records are always created as ``pending`` and *not* approved for
redistribution. A human still has to call the admin API to publish them, so a
discovery bug can never silently push a binary to users.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import asdict, dataclass
from pathlib import PurePosixPath
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..integrations.github import GitHubClient, GitHubError, GitHubRateLimitError
from ..models import Application, InstallerAsset, utcnow
from ..utils import parse_github_url
from .installers import resolve_license_policy
from .storage import (
    InstallerStorage,
    MirrorBundle,
    StorageError,
    get_installer_storage,
)

PLATFORM_EXTENSIONS: dict[str, set[str]] = {
    "windows": {".exe", ".msi"},
    "macos": {".dmg", ".pkg"},
    "linux": {".appimage", ".deb", ".rpm"},
    "android": {".apk"},
}

EXCLUDED_TOKENS = (
    "symbols",
    "debug",
    "pdb",
    "sha256",
    "checksum",
    "source",
    "src.",
    "test",
    "nupkg",
)

ARCH_TOKENS: dict[str, tuple[str, ...]] = {
    "arm64": ("arm64-v8a", "arm64", "aarch64", "armv8"),
    "armv7": ("armeabi-v7a", "armeabi", "armv7", "armhf"),
    "x64": ("x86_64", "x86-64", "x64", "amd64", "win64", "64-bit", "64bit"),
    "x86": ("win32", "x86", "i386", "i686", "32-bit", "32bit"),
}


class MirrorError(RuntimeError):
    """A single application could not be mirrored."""


@dataclass(frozen=True)
class SelectedAsset:
    release: dict[str, Any]
    asset: dict[str, Any]
    architecture: str | None
    score: int


@dataclass
class MirrorResult:
    slug: str
    status: str  # mirrored | skipped | error | dry_run
    reason: str | None = None
    version: str | None = None
    file_name: str | None = None
    size_bytes: int | None = None
    sha256: str | None = None
    asset_id: int | None = None
    download_url: str | None = None


def detect_architecture(file_name: str) -> str | None:
    lowered = file_name.lower()
    # A universal package works on every architecture, even when its filename
    # also mentions a target architecture (for example Bravearm64Universal.apk).
    if any(token in lowered for token in ("universal", "all-arch", "all_arch")):
        return None
    for arch, tokens in ARCH_TOKENS.items():
        if any(token in lowered for token in tokens):
            return arch
    return None


def _score_asset(file_name: str, platform: str, architecture: str | None) -> int | None:
    lowered = file_name.lower()
    suffix = PurePosixPath(lowered).suffix
    if suffix not in PLATFORM_EXTENSIONS.get(platform, set()):
        return None
    if any(token in lowered for token in EXCLUDED_TOKENS):
        return None

    score = {
        ".msi": 44,
        ".apk": 46,
        ".dmg": 44,
        ".appimage": 44,
        ".pkg": 42,
        ".exe": 38,
        ".deb": 36,
        ".rpm": 32,
    }.get(suffix, 0)

    if not architecture or architecture == "universal":
        if "universal" in lowered or "all-arch" in lowered or "all_arch" in lowered:
            score += 6
    if any(token in lowered for token in ("beta", "nightly", "canary", "alpha")):
        # Never publish a preview channel build, even when a repository does not
        # flag the release itself as a prerelease (e.g. Brave's nightly tags).
        return None
    if "portable" in lowered:
        score -= 30
    if "setup" in lowered or "install" in lowered:
        score += 8

    detected = detect_architecture(file_name)
    if architecture and detected:
        score += 12 if detected == architecture else -70
    elif platform == "android":
        # Prefer one universal APK over arm64/x64/armv7 splits whenever possible.
        universal_apk = any(
            token in lowered
            for token in ("universal", "all-arch", "all_arch", "generic")
        )
        if universal_apk:
            score += 20
        elif detected is None:
            score += 14
        elif detected == "arm64":
            score += 6
        elif detected == "armv7":
            score += 2
        elif detected in {"x64", "x86"}:
            score -= 40
    elif detected == "x64":
        score += 10
    elif detected == "x86":
        score -= 6
    elif detected == "arm64":
        score -= 30

    return score


def select_installer_asset(
    release: dict[str, Any],
    platform: str,
    architecture: str | None = None,
) -> SelectedAsset | None:
    """Pick the best installer asset in a release for a platform."""

    best: SelectedAsset | None = None
    for asset in release.get("assets") or []:
        name = asset.get("name") or ""
        if not name or not asset.get("download_url"):
            continue
        score = _score_asset(name, platform, architecture)
        if score is None or score < 0:
            continue
        candidate = SelectedAsset(
            release=release,
            asset=asset,
            architecture=detect_architecture(name),
            score=score,
        )
        if best is None or candidate.score > best.score:
            best = candidate
    return best


def build_release_tag(slug: str, version: str, platform: str, architecture: str) -> str:
    def clean(value: str) -> str:
        return re.sub(r"[^A-Za-z0-9._-]+", "-", value).strip(".-") or "unknown"

    tag = f"mirror-{clean(slug)}-{clean(version)}-{clean(platform)}-{clean(architecture)}"
    if len(tag) > 120:
        tag = tag[:120].rstrip(".-")
    return tag


async def download_installer(
    url: str,
    *,
    client: httpx.AsyncClient | None = None,
    max_bytes: int | None = None,
    timeout: float | None = None,
) -> tuple[bytes, str, str | None]:
    """Download an installer with a hard size cap; return bytes, SHA-256, type."""

    limit = max_bytes or settings.installer_max_download_bytes
    owns_client = client is None
    http = client or httpx.AsyncClient(
        follow_redirects=True,
        timeout=timeout or settings.installer_download_timeout_seconds,
    )
    digest = hashlib.sha256()
    chunks: list[bytes] = []
    total = 0
    try:
        async with http.stream("GET", url) as response:
            if response.status_code >= 400:
                raise MirrorError(f"Download failed with HTTP {response.status_code}.")
            declared = response.headers.get("content-length")
            if declared and declared.isdigit() and int(declared) > limit:
                raise MirrorError(
                    f"Installer is larger than the {limit // (1024 * 1024)} MiB mirror cap."
                )
            async for chunk in response.aiter_bytes():
                total += len(chunk)
                if total > limit:
                    raise MirrorError(
                        f"Installer exceeded the {limit // (1024 * 1024)} MiB mirror cap."
                    )
                digest.update(chunk)
                chunks.append(chunk)
            content_type = response.headers.get("content-type")
    except httpx.HTTPError as exc:
        raise MirrorError(f"Installer download failed: {exc}") from exc
    finally:
        if owns_client:
            await http.aclose()

    if total == 0:
        raise MirrorError("Installer download returned an empty file.")
    return b"".join(chunks), digest.hexdigest(), content_type


def _find_existing(
    db: Session, application_id: int, platform: str, architecture: str, version: str
) -> InstallerAsset | None:
    return db.scalar(
        select(InstallerAsset).where(
            InstallerAsset.application_id == application_id,
            InstallerAsset.platform == platform,
            InstallerAsset.architecture == architecture,
            InstallerAsset.version == version,
        )
    )


async def mirror_application(
    db: Session,
    application: Application,
    *,
    platform: str = "windows",
    architecture: str | None = None,
    force: bool = False,
    dry_run: bool = False,
    github: GitHubClient,
    storage: InstallerStorage,
    download_client: httpx.AsyncClient | None = None,
    max_bytes: int | None = None,
) -> MirrorResult:
    slug = application.slug
    if application.verification_status != "published":
        return MirrorResult(slug, "skipped", reason="Application is not published.")

    spdx_id = application.license.spdx_id if application.license else None
    policy, policy_reason = resolve_license_policy(spdx_id)
    if policy != "mirror-allowed":
        return MirrorResult(slug, "skipped", reason=policy_reason)

    parsed = parse_github_url(application.repository_url)
    if parsed is None:
        return MirrorResult(slug, "skipped", reason="Repository is not a GitHub URL.")
    owner, repo = parsed

    try:
        releases = await github.get_releases(owner, repo)
    except GitHubRateLimitError as exc:
        raise MirrorError(str(exc)) from exc
    except GitHubError as exc:
        return MirrorResult(slug, "error", reason=str(exc))

    usable = [
        release
        for release in releases
        if not release.get("draft") and not release.get("prerelease")
    ]
    usable.sort(key=lambda item: item.get("published_at") or utcnow(), reverse=True)

    for release in usable:
        selected = select_installer_asset(release, platform, architecture)
        if selected is None:
            continue
        if not selected.release.get("version"):
            continue

        version = str(selected.release["version"])[:100]
        resolved_arch = architecture or selected.architecture or "universal"
        asset = selected.asset
        file_name = asset["name"]
        declared_size = asset.get("size")
        limit = max_bytes or settings.installer_max_download_bytes

        if declared_size and declared_size > limit:
            return MirrorResult(
                slug,
                "skipped",
                reason=f"Installer is larger than the {limit // (1024 * 1024)} MiB mirror cap.",
                version=version,
                file_name=file_name,
                size_bytes=declared_size,
            )

        existing = _find_existing(db, application.id, platform, resolved_arch, version)
        if existing is not None and not force:
            return MirrorResult(
                slug,
                "skipped",
                reason="This build is already recorded.",
                version=version,
                file_name=existing.file_name,
                size_bytes=existing.size_bytes,
                sha256=existing.sha256,
                asset_id=existing.id,
            )

        if dry_run:
            return MirrorResult(
                slug,
                "dry_run",
                reason="Candidate found; nothing downloaded.",
                version=version,
                file_name=file_name,
                size_bytes=declared_size,
            )

        data, digest, content_type = await download_installer(
            asset["download_url"], client=download_client, max_bytes=limit
        )
        if declared_size and len(data) != declared_size:
            return MirrorResult(
                slug,
                "error",
                reason=(
                    f"Downloaded {len(data)} bytes but GitHub reported {declared_size}."
                ),
                version=version,
                file_name=file_name,
            )

        declared_digest = (asset.get("digest") or "").lower()
        if declared_digest.startswith("sha256:") and declared_digest[7:] != digest:
            return MirrorResult(
                slug,
                "error",
                reason="SHA-256 from GitHub does not match the downloaded file.",
                version=version,
                file_name=file_name,
            )

        tag = build_release_tag(slug, version, platform, resolved_arch)
        bundle = MirrorBundle(
            tag=tag,
            file_name=file_name,
            data=data,
            content_type=content_type or asset.get("content_type") or "application/octet-stream",
            slug=slug,
            version=version,
            platform=platform,
            architecture=resolved_arch,
            source_url=asset["download_url"],
            release_name=f"{application.name} {version} ({platform}/{resolved_arch})",
            release_body=(
                f"FreeVault mirror of {application.name} {version}.\n\n"
                f"Source: {selected.release.get('url') or application.repository_url}\n"
                f"Upstream file: {file_name}\n"
                f"SHA-256: {digest}\n"
            ),
            license_spdx=spdx_id,
            extra={"release_url": selected.release.get("url")},
        )
        try:
            stored = await storage.upload_mirror(bundle)
        except StorageError as exc:
            return MirrorResult(
                slug,
                "error",
                reason=f"Storage upload failed: {exc}",
                version=version,
                file_name=file_name,
                sha256=digest,
            )

        record = existing or InstallerAsset(
            application_id=application.id,
            platform=platform,
            architecture=resolved_arch,
            version=version,
            file_name=file_name,
        )
        record.file_name = file_name
        record.official_url = asset["download_url"]
        record.mirror_url = stored.download_url
        record.storage = stored.backend
        record.release_tag = tag
        record.size_bytes = len(data)
        record.sha256 = digest
        record.content_type = content_type or asset.get("content_type")
        record.license_policy = policy
        record.redistribution_approved = False
        record.status = "pending"
        record.verified_at = None
        record.notes = (
            f"Discovered from {selected.release.get('url') or application.repository_url}. "
            "Pending administrator approval for redistribution."
        )
        record.updated_at = utcnow()
        db.add(record)
        db.commit()
        db.refresh(record)

        return MirrorResult(
            slug,
            "mirrored",
            version=version,
            file_name=file_name,
            size_bytes=len(data),
            sha256=digest,
            asset_id=record.id,
            download_url=stored.download_url,
        )

    return MirrorResult(slug, "skipped", reason="No suitable installer asset in recent releases.")


async def mirror_applications(
    db: Session,
    slugs: list[str],
    *,
    platform: str = "windows",
    architecture: str | None = None,
    force: bool = False,
    dry_run: bool = False,
    github: GitHubClient | None = None,
    storage: InstallerStorage | None = None,
    download_client: httpx.AsyncClient | None = None,
    max_bytes: int | None = None,
) -> dict[str, Any]:
    if storage is None:
        storage = get_installer_storage()

    results: list[MirrorResult] = []

    async def run(gh: GitHubClient) -> None:
        for slug in slugs:
            application = db.scalar(
                select(Application).where(Application.slug == slug)
            )
            if application is None:
                results.append(MirrorResult(slug, "error", reason="Application not found."))
                continue
            try:
                result = await mirror_application(
                    db,
                    application,
                    platform=platform,
                    architecture=architecture,
                    force=force,
                    dry_run=dry_run,
                    github=gh,
                    storage=storage,
                    download_client=download_client,
                    max_bytes=max_bytes,
                )
            except MirrorError as exc:
                db.rollback()
                results.append(MirrorResult(slug, "error", reason=str(exc)))
                break
            results.append(result)

    if github is not None:
        await run(github)
    else:
        async with GitHubClient() as gh:
            await run(gh)

    mirrored = sum(1 for item in results if item.status == "mirrored")
    skipped = sum(1 for item in results if item.status == "skipped")
    errors = sum(1 for item in results if item.status == "error")
    dry = sum(1 for item in results if item.status == "dry_run")
    return {
        "summary": {
            "requested": len(slugs),
            "mirrored": mirrored,
            "skipped": skipped,
            "errors": errors,
            "dry_run": dry,
            "pending_approval": mirrored,
        },
        "results": [asdict(item) for item in results],
    }
