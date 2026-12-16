"""Explainable verification evidence for published applications.

FreeVault does not run malware scans or claim that software is "safe". Instead
this module reports, deterministically, which pieces of evidence exist in the
database and when they were last checked. Every status is derived from stored
metadata only; nothing is inferred beyond what FreeVault actually recorded.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone
from urllib.parse import urlparse

from ..direct_downloads import direct_downloads_for
from ..models import Application
from .installers import public_installers

VERIFIED = "verified"
PARTIAL = "partial"
PENDING = "pending"
OUTDATED = "outdated"
FAILED = "failed"

STATUS_LABELS = {
    VERIFIED: "Verified",
    PARTIAL: "Partially verified",
    PENDING: "Pending verification",
    OUTDATED: "Verification outdated",
    FAILED: "Verification failed",
}

OUTDATED_AFTER = timedelta(days=45)

DIMENSION_LABELS = {
    "metadata": "Metadata",
    "license": "License",
    "source": "Source and links",
    "integrity": "File integrity",
}


def _utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def _secure_url(value: str | None) -> bool:
    if not value:
        return False
    try:
        parsed = urlparse(value)
    except ValueError:
        return False
    return parsed.scheme == "https" and bool(parsed.netloc)


def _is_outdated(checked_at: datetime | None, now: datetime) -> bool:
    checked = _utc(checked_at)
    if checked is None:
        return False
    return now - checked > OUTDATED_AFTER


def _build(application: Application, now: datetime) -> dict:
    dimensions: list[dict] = []

    # --- Metadata -------------------------------------------------------
    metadata_missing: list[str] = []
    if not (application.name or "").strip():
        metadata_missing.append("name")
    if not (application.short_description or "").strip():
        metadata_missing.append("summary")
    if not (application.description or "").strip():
        metadata_missing.append("description")
    if not (application.latest_version or "").strip():
        metadata_missing.append("version")
    if not (application.website_url or application.repository_url):
        metadata_missing.append("official link")

    if metadata_missing:
        metadata_status = FAILED
        metadata_details = "Missing required metadata: " + ", ".join(metadata_missing)
    elif application.last_checked is None:
        metadata_status = PENDING
        metadata_details = "Metadata is present but has no recorded verification timestamp."
    else:
        metadata_status = VERIFIED
        metadata_details = (
            "Name, description, category, version, and repository metadata recorded."
        )

    dimensions.append(
        {
            "key": "metadata",
            "name": DIMENSION_LABELS["metadata"],
            "status": metadata_status,
            "status_label": STATUS_LABELS[metadata_status],
            "checked_at": application.last_checked,
            "source_url": application.repository_url or application.website_url,
            "details": metadata_details,
        }
    )

    # --- License --------------------------------------------------------
    license_obj = application.license
    if license_obj is None:
        license_status = PENDING
        license_details = "No license decision has been recorded for this listing."
        license_source = None
    elif not license_obj.osi_approved or not license_obj.allowed:
        license_status = FAILED
        license_details = (
            f"{license_obj.spdx_id} is not on FreeVault's reviewed OSI-approved allowlist."
        )
        license_source = license_obj.url
    elif application.license_checked_at is None:
        license_status = PENDING
        license_details = f"{license_obj.spdx_id} is recorded but was never timestamped."
        license_source = license_obj.url
    else:
        license_status = VERIFIED
        license_details = (
            f"{license_obj.spdx_id} — {license_obj.name}. "
            + (
                application.license_evidence
                or "License metadata was reviewed against the project's published license."
            )
        )
        license_source = license_obj.url

    dimensions.append(
        {
            "key": "license",
            "name": DIMENSION_LABELS["license"],
            "status": license_status,
            "status_label": STATUS_LABELS[license_status],
            "checked_at": application.license_checked_at,
            "source_url": license_source,
            "details": license_details,
        }
    )

    # --- Source and links ----------------------------------------------
    repository_ok = _secure_url(application.repository_url)
    website_ok_url = _secure_url(application.website_url)
    if not repository_ok:
        source_status = FAILED
        source_details = "The source repository URL is missing or is not served over HTTPS."
    elif application.website_url and not website_ok_url:
        source_status = FAILED
        source_details = "The official website URL is not served over HTTPS."
    elif application.website_ok is False:
        source_status = FAILED
        source_details = "The last link check could not reach the official website."
    elif application.website_ok is None or application.last_link_check is None:
        source_status = PENDING
        source_details = "Official links are recorded but have not been checked yet."
    else:
        source_status = VERIFIED
        source_details = (
            "Official website and source repository resolve over HTTPS and passed the "
            "last link check."
        )

    dimensions.append(
        {
            "key": "source",
            "name": DIMENSION_LABELS["source"],
            "status": source_status,
            "status_label": STATUS_LABELS[source_status],
            "checked_at": application.last_link_check,
            "source_url": application.website_url or application.repository_url,
            "details": source_details,
        }
    )

    # --- File integrity -------------------------------------------------
    mirrors = [
        asset
        for asset in public_installers(application)
        if asset.sha256 and asset.status == "available" and asset.redistribution_approved
    ]
    direct = direct_downloads_for(application)
    direct_with_digest = [item for item in direct if item.get("sha256")]
    digest_count = len(mirrors) + len(direct_with_digest)
    download_count = len(mirrors) + len(direct)

    integrity_checked_at = max(
        (_utc(asset.verified_at) for asset in mirrors if asset.verified_at is not None),
        default=None,
    )

    if digest_count > 0:
        integrity_status = VERIFIED
        integrity_details = (
            f"SHA-256 recorded for {digest_count} of {download_count} available downloads. "
            "FreeVault mirror files are re-checked before they are served."
        )
    elif download_count > 0:
        integrity_status = PENDING
        integrity_details = (
            f"{download_count} download source{'s' if download_count != 1 else ''} on record, "
            "but no SHA-256 checksum is published."
        )
    else:
        integrity_status = PENDING
        integrity_details = (
            "No downloadable installer with a checksum is on record; this listing links to "
            "the official project pages."
        )

    dimensions.append(
        {
            "key": "integrity",
            "name": DIMENSION_LABELS["integrity"],
            "status": integrity_status,
            "status_label": STATUS_LABELS[integrity_status],
            "checked_at": integrity_checked_at,
            "source_url": None,
            "details": integrity_details,
        }
    )

    # --- Overall --------------------------------------------------------
    core = {item["key"]: item for item in dimensions}
    core_statuses = [core[key]["status"] for key in ("metadata", "license", "source")]

    if FAILED in core_statuses:
        overall = FAILED
    elif all(status == VERIFIED for status in core_statuses):
        core_checks = [
            core["metadata"]["checked_at"],
            core["license"]["checked_at"],
            core["source"]["checked_at"],
        ]
        if any(_is_outdated(checked, now) for checked in core_checks):
            overall = OUTDATED
        elif integrity_status == VERIFIED:
            overall = VERIFIED
        else:
            overall = PARTIAL
    elif any(status == VERIFIED for status in core_statuses):
        overall = PARTIAL
    else:
        overall = PENDING

    check_times = [
        _utc(item["checked_at"]) for item in dimensions if item["checked_at"] is not None
    ]
    checked_at = max(check_times) if check_times else None

    return {
        "status": overall,
        "label": STATUS_LABELS[overall],
        "checked_at": checked_at,
        "dimensions": dimensions,
        "disclaimer": (
            "FreeVault records metadata, license, and link checks. These are not a malware "
            "scan or a security certification."
        ),
    }


def build_verification(application: Application) -> dict:
    return _build(application, datetime.now(timezone.utc))
