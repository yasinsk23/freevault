"""Installer storage backends."""

from __future__ import annotations

from ...config import settings
from .base import (
    InstallerStorage,
    MirrorBundle,
    StorageConflictError,
    StorageError,
    StoredInstaller,
    build_metadata,
    build_sha256sums,
    sha256_bytes,
    sha256_file,
)
from .github import GitHubReleaseStorage

__all__ = [
    "InstallerStorage",
    "MirrorBundle",
    "StorageConflictError",
    "StorageError",
    "StoredInstaller",
    "GitHubReleaseStorage",
    "build_metadata",
    "build_sha256sums",
    "get_installer_storage",
    "parse_mirror_repo",
    "sha256_bytes",
    "sha256_file",
]


def parse_mirror_repo(value: str | None) -> tuple[str, str] | None:
    if not value:
        return None
    cleaned = value.strip().strip("/")
    if "/" not in cleaned:
        return None
    owner, repo = cleaned.split("/", 1)
    if not owner or not repo:
        return None
    return owner, repo


def get_installer_storage(backend: str | None = None) -> InstallerStorage:
    """Build the configured storage backend.

    GitHub Releases is the only implementation today; R2/S3 will plug in here
    without changing callers.
    """

    name = (backend or settings.installer_storage_backend or "github").lower()
    if name == "github":
        parsed = parse_mirror_repo(settings.installer_mirror_repo)
        if parsed is None:
            raise StorageError(
                "INSTALLER_MIRROR_REPO must be set to 'owner/repo' before mirroring installers."
            )
        return GitHubReleaseStorage(parsed[0], parsed[1])
    raise StorageError(f"Unsupported installer storage backend: {name}")
