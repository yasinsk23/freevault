"""On-demand integrity checks for mirrored installers.

A mirror URL is stable, but the bytes behind it are not immutable. FreeVault
re-downloads a mirrored installer before serving it once the last verification
is older than ``INSTALLER_VERIFICATION_TTL_HOURS`` and compares the size and
SHA-256 digest with the reviewed record. A mismatch takes the asset out of
service instead of redirecting users to unexpected bytes.
"""

from __future__ import annotations

import hashlib
from dataclasses import dataclass
from datetime import datetime, timedelta

import httpx

from ..config import settings
from ..models import InstallerAsset
from ..utils import as_utc, utc_now


@dataclass(frozen=True)
class VerificationResult:
    """Outcome of re-downloading and hashing a mirrored installer."""

    ok: bool
    sha256: str | None
    size_bytes: int | None
    message: str
    integrity: bool = False

    @property
    def verified_at(self) -> datetime | None:
        return utc_now() if self.ok else None


def needs_verification(
    asset: InstallerAsset,
    *,
    now: datetime | None = None,
    ttl_hours: float | None = None,
) -> bool:
    """True when a public mirror should be re-checked before redirecting."""

    if not asset.mirror_url or not asset.sha256:
        return False
    checked = as_utc(asset.verified_at)
    if checked is None:
        return True
    ttl = settings.installer_verification_ttl_hours if ttl_hours is None else ttl_hours
    return (now or utc_now()) - checked >= timedelta(hours=ttl)


async def verify_installer(
    asset: InstallerAsset,
    *,
    client: httpx.AsyncClient | None = None,
    max_bytes: int | None = None,
    timeout: float | None = None,
) -> VerificationResult:
    """Download a mirror and compare it with the approved size and digest.

    The body is streamed into the hasher, never buffered, so large installers do
    not exhaust the worker's memory. Transport failures leave the existing
    approval untouched; only size or digest mismatches are integrity failures.
    """

    if not asset.mirror_url:
        return VerificationResult(False, None, None, "Installer has no mirror URL.", True)
    expected_sha256 = (asset.sha256 or "").strip().lower()
    if not expected_sha256:
        return VerificationResult(
            False, None, None, "Installer has no approved SHA-256 digest.", True
        )

    limit = max_bytes or settings.installer_max_download_bytes
    owns_client = client is None
    http = client or httpx.AsyncClient(
        follow_redirects=True,
        timeout=timeout or settings.installer_download_timeout_seconds,
    )
    digest = hashlib.sha256()
    total = 0
    try:
        async with http.stream("GET", asset.mirror_url) as response:
            if response.status_code >= 400:
                return VerificationResult(
                    False,
                    None,
                    None,
                    f"Mirror returned HTTP {response.status_code}.",
                    False,
                )
            declared = response.headers.get("content-length")
            if declared and declared.isdigit() and int(declared) > limit:
                return VerificationResult(
                    False,
                    None,
                    int(declared),
                    f"Mirror is larger than the {limit // (1024 * 1024)} MiB verification cap.",
                    True,
                )
            async for chunk in response.aiter_bytes():
                total += len(chunk)
                if total > limit:
                    return VerificationResult(
                        False,
                        None,
                        total,
                        f"Mirror exceeded the {limit // (1024 * 1024)} MiB verification cap.",
                        True,
                    )
                digest.update(chunk)
    except httpx.HTTPError as exc:
        detail = str(exc) or type(exc).__name__
        return VerificationResult(
            False, None, None, f"Could not download the mirror: {detail}", False
        )
    finally:
        if owns_client:
            await http.aclose()

    actual = digest.hexdigest()
    if total == 0:
        return VerificationResult(False, actual, total, "Mirror returned an empty file.", True)
    if asset.size_bytes is not None and total != asset.size_bytes:
        return VerificationResult(
            False,
            actual,
            total,
            f"Size changed: expected {asset.size_bytes} bytes, mirror has {total}.",
            True,
        )
    if actual != expected_sha256:
        return VerificationResult(
            False,
            actual,
            total,
            "SHA-256 digest does not match the approved installer.",
            True,
        )
    return VerificationResult(
        True, actual, total, "Size and SHA-256 match the approved installer."
    )
