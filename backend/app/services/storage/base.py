"""Storage abstraction for mirrored installers.

Stage 2 ships a GitHub Releases backend. A future R2/S3 backend only has to
implement the same interface; the API and database already store the backend
name plus a stable FreeVault download path, so swapping storage never changes
client-facing URLs.
"""

from __future__ import annotations

import hashlib
from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

CHUNK_SIZE = 1024 * 1024


class StorageError(RuntimeError):
    """Raised when a storage backend cannot complete an operation."""


class StorageConflictError(StorageError):
    """Raised when an object already exists and cannot be replaced."""


@dataclass(frozen=True)
class StoredInstaller:
    backend: str
    download_url: str
    storage_path: str
    size_bytes: int
    sha256: str
    release_tag: str | None = None


@dataclass
class MirrorBundle:
    """Installer bytes plus the metadata FreeVault records and publishes."""

    tag: str
    file_name: str
    data: bytes
    content_type: str = "application/octet-stream"
    slug: str = ""
    version: str = ""
    platform: str = ""
    architecture: str = ""
    source_url: str | None = None
    release_name: str | None = None
    release_body: str | None = None
    license_spdx: str | None = None
    extra: dict[str, Any] = field(default_factory=dict)


def sha256_bytes(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def sha256_file(path: str | Path) -> str:
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(CHUNK_SIZE), b""):
            digest.update(chunk)
    return digest.hexdigest()


def build_sha256sums(file_name: str, digest: str) -> bytes:
    """Return a GNU coreutils compatible checksum file."""

    return f"{digest}  {file_name}\n".encode("utf-8")


def build_metadata(bundle: MirrorBundle, digest: str) -> bytes:
    import json

    payload = {
        "application": bundle.slug or None,
        "version": bundle.version or None,
        "platform": bundle.platform or None,
        "architecture": bundle.architecture or None,
        "file_name": bundle.file_name,
        "size_bytes": len(bundle.data),
        "sha256": digest,
        "content_type": bundle.content_type,
        "source_url": bundle.source_url,
        "license": bundle.license_spdx,
        "mirrored_at": datetime.now(timezone.utc).isoformat(),
        "mirrored_by": "FreeVault",
    }
    if bundle.extra:
        payload["extra"] = bundle.extra
    return json.dumps(payload, indent=2, sort_keys=True).encode("utf-8")


class InstallerStorage(ABC):
    """Interface implemented by every read/write installer backend."""

    name: str = "base"

    @abstractmethod
    async def upload(self, bundle: MirrorBundle) -> StoredInstaller:
        """Store installer bytes and return the public download location."""

    @abstractmethod
    async def delete(self, storage_path: str) -> bool:
        """Remove a stored installer. Returns False when it was already gone."""

    async def aclose(self) -> None:  # pragma: no cover - trivial default
        return None
