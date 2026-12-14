"""Installer asset API.

Public clients can only see assets FreeVault may legally mirror and has
approved. Administrators register builds, record digests, and publish them.
"""

from __future__ import annotations

from urllib.parse import urlparse

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from fastapi.responses import RedirectResponse
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from ..database import get_db
from ..dependencies import require_admin
from ..models import Application, InstallerAsset, utcnow
from ..schemas import (
    InstallerAdminOut,
    InstallerCreate,
    InstallerUpdate,
    InstallerVerificationOut,
)
from ..serializers import installer_admin_out
from ..services.installer_verification import (
    VerificationResult,
    needs_verification,
    verify_installer,
)
from ..services.installers import (
    InstallerValidationError,
    is_public,
    normalize_architecture,
    normalize_platform,
    normalize_sha256,
    normalize_status,
    normalize_storage,
    resolve_license_policy,
)

router = APIRouter(prefix="/api/installers", tags=["installers"])
admin_router = APIRouter(
    prefix="/api/admin/installers",
    tags=["installers"],
    dependencies=[Depends(require_admin)],
)


def _validate_url(value: str | None, field: str) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    parsed = urlparse(cleaned)
    if parsed.scheme not in {"https", "http"} or not parsed.netloc:
        raise InstallerValidationError(f"{field} must be an absolute http(s) URL.")
    if field == "mirror_url" and parsed.scheme != "https":
        raise InstallerValidationError("mirror_url must use HTTPS.")
    return cleaned


def _ensure_safe_to_publish(asset: InstallerAsset) -> None:
    if asset.mirror_url and not asset.sha256:
        raise InstallerValidationError(
            "A mirrored installer requires a SHA-256 digest before it can be stored."
        )
    if asset.redistribution_approved:
        if asset.license_policy != "mirror-allowed":
            raise InstallerValidationError(
                "Redistribution is not allowed for this project's license."
            )
        if not asset.mirror_url:
            raise InstallerValidationError(
                "Approved redistribution requires a mirror_url."
            )
        if not asset.sha256:
            raise InstallerValidationError(
                "Approved redistribution requires a SHA-256 digest."
            )


def _apply_fields(asset: InstallerAsset, payload: InstallerCreate | InstallerUpdate) -> None:
    data = payload.model_dump(exclude_unset=True)
    nullable = {
        "official_url",
        "mirror_url",
        "release_tag",
        "size_bytes",
        "sha256",
        "notes",
    }
    for field in (
        "platform",
        "architecture",
        "version",
        "file_name",
        "official_url",
        "mirror_url",
        "storage",
        "release_tag",
        "size_bytes",
        "sha256",
        "status",
        "redistribution_approved",
        "notes",
    ):
        if field in data and (data[field] is not None or field in nullable):
            setattr(asset, field, data[field])

    asset.platform = normalize_platform(asset.platform)
    asset.architecture = normalize_architecture(asset.architecture)
    asset.storage = normalize_storage(asset.storage)
    asset.status = normalize_status(asset.status)
    asset.sha256 = normalize_sha256(asset.sha256)
    asset.official_url = _validate_url(asset.official_url, "official_url")
    asset.mirror_url = _validate_url(asset.mirror_url, "mirror_url")


def _refresh_policy(asset: InstallerAsset, spdx_id: str | None) -> None:
    asset.license_policy, _reason = resolve_license_policy(spdx_id)
    _ensure_safe_to_publish(asset)


def _apply_verification(asset: InstallerAsset, result: VerificationResult) -> None:
    if result.ok:
        asset.verified_at = result.verified_at
        if asset.redistribution_approved and asset.status == "unavailable":
            asset.status = "available"
        return
    if result.integrity and asset.redistribution_approved:
        asset.status = "unavailable"
        asset.verified_at = None


def _verification_out(asset: InstallerAsset, result: VerificationResult) -> dict:
    return {
        "id": asset.id,
        "ok": result.ok,
        "sha256": result.sha256,
        "size_bytes": result.size_bytes,
        "message": result.message,
        "status": asset.status,
        "verified_at": asset.verified_at,
    }


@router.get("/{asset_id}/download", include_in_schema=True)
async def download_installer(asset_id: int, db: Session = Depends(get_db)):
    """Redirect to the mirrored installer, if it is safe to serve.

    The redirect is stable FreeVault API surface; storage backends can change
    without clients noticing. Unapproved or unpublished assets return 404 so
    their mirror URLs are never leaked. Assets whose last integrity check is
    stale are re-downloaded and hashed before the redirect; a mismatch takes
    the asset out of service and returns 409.
    """

    asset = db.get(InstallerAsset, asset_id)
    if asset is None or not is_public(asset):
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Installer not found.")

    if needs_verification(asset):
        result = await verify_installer(asset)
        _apply_verification(asset, result)
        db.commit()
        db.refresh(asset)
        if not result.ok:
            if result.integrity:
                raise HTTPException(
                    status_code=status.HTTP_409_CONFLICT,
                    detail=(
                        "This installer failed integrity verification and is no "
                        "longer available. Please try again later."
                    ),
                )
            raise HTTPException(
                status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
                detail="The installer mirror could not be checked. Please retry.",
                headers={"Retry-After": "60"},
            )

    return RedirectResponse(
        url=asset.mirror_url,
        status_code=status.HTTP_302_FOUND,
        headers={"Cache-Control": "no-store"},
    )


@admin_router.get("", response_model=list[InstallerAdminOut])
def list_installers(
    application_id: int | None = None,
    status_filter: str | None = Query(default=None, alias="status"),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    stmt = select(InstallerAsset).order_by(
        InstallerAsset.application_id, InstallerAsset.platform, InstallerAsset.architecture
    )
    if application_id is not None:
        stmt = stmt.where(InstallerAsset.application_id == application_id)
    if status_filter is not None:
        stmt = stmt.where(InstallerAsset.status == normalize_status(status_filter))
    return [installer_admin_out(asset) for asset in db.scalars(stmt.limit(limit)).all()]


@admin_router.post("", response_model=InstallerAdminOut, status_code=status.HTTP_201_CREATED)
def create_installer(
    payload: InstallerCreate,
    response: Response,
    db: Session = Depends(get_db),
):
    application = db.scalar(
        select(Application).where(Application.slug == payload.slug.strip())
    )
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")

    spdx_id = application.license.spdx_id if application.license else None

    try:
        asset = InstallerAsset(
            application_id=application.id,
            platform="windows",
            architecture="x64",
            version="0",
            file_name="installer",
            storage="official",
            status="pending",
            redistribution_approved=False,
        )
        _apply_fields(asset, payload)
        _refresh_policy(asset, spdx_id)
    except InstallerValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc

    existing = db.scalar(
        select(InstallerAsset).where(
            InstallerAsset.application_id == application.id,
            InstallerAsset.platform == asset.platform,
            InstallerAsset.architecture == asset.architecture,
            InstallerAsset.version == asset.version,
        )
    )
    if existing is not None:
        try:
            _apply_fields(existing, payload)
            _refresh_policy(existing, spdx_id)
        except InstallerValidationError as exc:
            db.rollback()
            raise HTTPException(
                status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
            ) from exc
        existing.updated_at = utcnow()
        db.commit()
        db.refresh(existing)
        response.status_code = status.HTTP_200_OK
        return installer_admin_out(existing)

    db.add(asset)
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An installer for this build already exists.",
        ) from exc
    db.refresh(asset)
    return installer_admin_out(asset)


@admin_router.patch("/{asset_id}", response_model=InstallerAdminOut)
def update_installer(
    asset_id: int,
    payload: InstallerUpdate,
    db: Session = Depends(get_db),
):
    asset = db.get(InstallerAsset, asset_id)
    if asset is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Installer not found.")
    spdx_id = asset.application.license.spdx_id if asset.application.license else None
    try:
        _apply_fields(asset, payload)
        _refresh_policy(asset, spdx_id)
    except InstallerValidationError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc
    if asset.status == "available" and is_public(asset) and asset.verified_at is None:
        asset.verified_at = utcnow()
    try:
        db.commit()
    except IntegrityError as exc:
        db.rollback()
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Another installer already uses this platform, architecture, and version.",
        ) from exc
    db.refresh(asset)
    return installer_admin_out(asset)


@admin_router.post(
    "/{asset_id}/verify", response_model=InstallerVerificationOut, tags=["installers"]
)
async def verify_installer_asset(asset_id: int, db: Session = Depends(get_db)):
    """Force a fresh download-and-hash check of an installer mirror."""

    asset = db.get(InstallerAsset, asset_id)
    if asset is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Installer not found.")
    if not asset.mirror_url or not asset.sha256:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="A mirror URL and SHA-256 digest are required for verification.",
        )
    result = await verify_installer(asset)
    _apply_verification(asset, result)
    db.commit()
    db.refresh(asset)
    return _verification_out(asset, result)


@admin_router.delete("/{asset_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_installer(asset_id: int, db: Session = Depends(get_db)):
    asset = db.get(InstallerAsset, asset_id)
    if asset is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Installer not found.")
    db.delete(asset)
    db.commit()
    return None
