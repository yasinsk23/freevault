"""Installer asset policy and lookup helpers.

FreeVault only hands out a mirrored binary when all of the following hold:

* the project's license is on the reviewed allowlist,
* an administrator has explicitly approved redistribution,
* an https mirror URL and a SHA-256 digest are recorded,
* the asset status is ``available``.

Everything else stays a pointer to the publisher's official download page. The
public API never exposes a mirror URL directly; clients use the stable
``/api/installers/{id}/download`` endpoint so the storage backend can change
without touching the frontend.
"""

from __future__ import annotations

import re

from ..models import Application, InstallerAsset
from .verification import ALLOWED_SPDX

PLATFORMS = frozenset({"windows", "macos", "linux", "android"})
ARCHITECTURES = frozenset({"x64", "x86", "arm64", "armv7", "universal"})
STATUSES = frozenset({"pending", "available", "unavailable", "yanked"})
STORAGE_BACKENDS = frozenset({"official", "github", "r2"})

PLATFORM_ALIASES = {
    "win": "windows",
    "win32": "windows",
    "win64": "windows",
    "osx": "macos",
    "mac": "macos",
    "darwin": "macos",
}

ARCHITECTURE_ALIASES = {
    "amd64": "x64",
    "x86_64": "x64",
    "x64": "x64",
    "64-bit": "x64",
    "i386": "x86",
    "i686": "x86",
    "386": "x86",
    "x86": "x86",
    "32-bit": "x86",
    "aarch64": "arm64",
    "arm64": "arm64",
    "armv8": "arm64",
    "armv7": "armv7",
    "armhf": "armv7",
    "all": "universal",
    "any": "universal",
    "universal": "universal",
}

SHA256_RE = re.compile(r"^[a-f0-9]{64}$")


class InstallerValidationError(ValueError):
    """Raised when an installer record would be unsafe to publish."""


def normalize_platform(raw: str) -> str:
    value = (raw or "").strip().lower()
    value = PLATFORM_ALIASES.get(value, value)
    if value not in PLATFORMS:
        raise InstallerValidationError(
            f"Unsupported platform '{raw}'. Use one of: {', '.join(sorted(PLATFORMS))}."
        )
    return value


def normalize_architecture(raw: str) -> str:
    value = (raw or "").strip().lower()
    value = ARCHITECTURE_ALIASES.get(value, value)
    if value not in ARCHITECTURES:
        raise InstallerValidationError(
            f"Unsupported architecture '{raw}'. Use one of: {', '.join(sorted(ARCHITECTURES))}."
        )
    return value


def normalize_sha256(raw: str | None) -> str | None:
    if raw is None:
        return None
    value = raw.strip().lower()
    if not value:
        return None
    if not SHA256_RE.match(value):
        raise InstallerValidationError("sha256 must be 64 hexadecimal characters.")
    return value


def normalize_status(raw: str) -> str:
    value = (raw or "").strip().lower()
    if value not in STATUSES:
        raise InstallerValidationError(
            f"Unsupported status '{raw}'. Use one of: {', '.join(sorted(STATUSES))}."
        )
    return value


def normalize_storage(raw: str | None) -> str:
    value = (raw or "official").strip().lower()
    if value not in STORAGE_BACKENDS:
        raise InstallerValidationError(
            f"Unsupported storage backend '{raw}'. Use one of: {', '.join(sorted(STORAGE_BACKENDS))}."
        )
    return value


def resolve_license_policy(spdx_id: str | None) -> tuple[str, str]:
    """Return the redistribution verdict derived from the project license.

    All OSI-approved licenses on FreeVault's allowlist permit verbatim
    redistribution, some with conditions (attribution, source availability for
    copyleft). Licenses outside the allowlist are treated as official-only
    regardless of how freely the publisher distributes their own binaries.
    """

    if spdx_id and spdx_id in ALLOWED_SPDX:
        return "mirror-allowed", "OSI-approved license permits verbatim redistribution."
    return "official-only", "License is not on the redistribution allowlist; link to the publisher."


def is_public(asset: InstallerAsset) -> bool:
    """True when the asset can be offered as a FreeVault-hosted install."""

    return bool(
        asset.status == "available"
        and asset.redistribution_approved
        and asset.license_policy == "mirror-allowed"
        and asset.mirror_url
        and asset.sha256
    )


def public_installers(application: Application) -> list[InstallerAsset]:
    assets = [asset for asset in application.installers if is_public(asset)]
    return sorted(assets, key=lambda asset: (asset.platform, asset.architecture, asset.version))


def find_build(
    application: Application,
    platform: str,
    architecture: str,
    version: str,
) -> InstallerAsset | None:
    for asset in application.installers:
        if (
            asset.platform == platform
            and asset.architecture == architecture
            and asset.version == version
        ):
            return asset
    return None
