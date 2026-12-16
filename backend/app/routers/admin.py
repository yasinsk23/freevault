from __future__ import annotations

from datetime import timedelta

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..dependencies import require_admin
from ..models import (
    Application,
    AuditLog,
    Category,
    Comment,
    DiscoveryJob,
    Release,
    Suggestion,
)
from ..schemas import (
    AdminStats,
    AuditRequest,
    CommentModeration,
    DiscoveryRequest,
    InstallerDiscoveryRequest,
    JobOut,
    QuarantineItem,
    RefreshRequest,
)
from ..services.discovery import run_discovery
from ..services.health_audit import audit_health
from ..services.installers import (
    InstallerValidationError,
    normalize_architecture,
    normalize_platform,
)
from ..services.mirroring import mirror_applications
from ..services.releases import refresh_releases
from ..services.storage import StorageError, get_installer_storage
from ..utils import utc_now


router = APIRouter(
    prefix="/api/admin",
    tags=["administration"],
    dependencies=[Depends(require_admin)],
)


def _job_out(job: DiscoveryJob) -> dict:
    return {
        "id": job.id,
        "query": job.query,
        "status": job.status,
        "started_at": job.started_at,
        "finished_at": job.finished_at,
        "repositories_found": job.repositories_found,
        "projects_published": job.projects_published,
        "projects_quarantined": job.projects_quarantined,
        "projects_rejected": job.projects_rejected,
        "error_details": job.error_details,
    }


@router.post("/discover")
async def discover(
    payload: DiscoveryRequest | None = None,
    db: Session = Depends(get_db),
):
    payload = payload or DiscoveryRequest()
    try:
        result = await run_discovery(
            db,
            queries=payload.queries,
            per_query=payload.per_query,
        )
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)) from exc
    job = db.get(DiscoveryJob, result.job_id)
    return {
        "job": _job_out(job) if job else None,
        "summary": {
            "repositories_found": result.repositories_found,
            "published": result.published,
            "quarantined": result.quarantined,
            "rejected": result.rejected,
        },
        "warnings": result.warnings,
    }


@router.post("/refresh-releases")
async def refresh_release_data(
    payload: RefreshRequest | None = None,
    db: Session = Depends(get_db),
):
    payload = payload or RefreshRequest()
    result = await refresh_releases(
        db,
        slugs=payload.slugs,
        limit=payload.limit,
    )
    return {"summary": result}


@router.post("/installers/discover")
async def discover_installers(
    payload: InstallerDiscoveryRequest,
    db: Session = Depends(get_db),
):
    """Find, verify, and mirror installers for the given applications.

    Discovered builds are stored as ``pending`` and are not redistributed until
    an administrator approves them.
    """

    try:
        platform = normalize_platform(payload.platform)
        architecture = (
            normalize_architecture(payload.architecture)
            if payload.architecture
            else None
        )
    except InstallerValidationError as exc:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail=str(exc)
        ) from exc

    try:
        storage = get_installer_storage()
    except StorageError as exc:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)
        ) from exc

    return await mirror_applications(
        db,
        payload.slugs,
        platform=platform,
        architecture=architecture,
        force=payload.force,
        dry_run=payload.dry_run,
        storage=storage,
    )


@router.post("/audit")
async def run_audit(
    payload: AuditRequest | None = None,
    db: Session = Depends(get_db),
):
    payload = payload or AuditRequest()
    result = await audit_health(
        db,
        check_official_links=payload.check_links,
        limit=payload.limit,
    )
    return {"summary": result}


@router.get("/jobs", response_model=list[JobOut])
def list_jobs(
    limit: int = Query(default=25, ge=1, le=100),
    db: Session = Depends(get_db),
):
    jobs = db.scalars(
        select(DiscoveryJob).order_by(DiscoveryJob.started_at.desc()).limit(limit)
    ).all()
    return [_job_out(job) for job in jobs]


@router.get("/quarantine", response_model=list[QuarantineItem])
def quarantine(
    review_status: str = Query(default="quarantined", pattern="^(quarantined|rejected|all)$"),
    limit: int = Query(default=100, ge=1, le=500),
    db: Session = Depends(get_db),
):
    stmt = select(Application)
    if review_status == "all":
        stmt = stmt.where(Application.verification_status.in_(["quarantined", "rejected"]))
    else:
        stmt = stmt.where(Application.verification_status == review_status)
    applications = db.scalars(
        stmt.order_by(Application.discovered_at.desc()).limit(limit)
    ).unique().all()
    return [
        {
            "id": application.id,
            "name": application.name,
            "slug": application.slug,
            "repository_url": application.repository_url,
            "verification_status": application.verification_status,
            "verification_note": application.verification_note,
            "discovered_at": application.discovered_at,
        }
        for application in applications
    ]


@router.get("/stats", response_model=AdminStats)
def admin_stats(db: Session = Depends(get_db)):
    def count_where(*conditions) -> int:
        return int(
            db.scalar(select(func.count(Application.id)).where(*conditions)) or 0
        )

    published = count_where(Application.verification_status == "published")
    quarantined = count_where(Application.verification_status == "quarantined")
    rejected = count_where(Application.verification_status == "rejected")
    total_catalog = int(db.scalar(select(func.count(Application.id))) or 0)
    latest_discovery = db.scalar(select(func.max(DiscoveryJob.finished_at)))
    latest_check = db.scalar(
        select(func.max(Application.last_checked)).where(
            Application.verification_status == "published"
        )
    )
    stale_cutoff = utc_now() - timedelta(days=7)
    stale = count_where(
        Application.verification_status == "published",
        (Application.last_checked.is_(None)) | (Application.last_checked < stale_cutoff),
    )
    return {
        "published": published,
        "quarantined": quarantined,
        "rejected": rejected,
        "categories": int(db.scalar(select(func.count(Category.id))) or 0),
        "releases_tracked": int(db.scalar(select(func.count(Release.id))) or 0),
        "audit_events": int(db.scalar(select(func.count(AuditLog.id))) or 0),
        "last_discovery": latest_discovery,
        "last_successful_check": latest_check,
        "stale_applications": stale,
        "total_catalog": total_catalog,
    }


@router.get("/audit-logs")
def audit_logs(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    logs = db.scalars(
        select(AuditLog).order_by(AuditLog.checked_at.desc()).limit(limit)
    ).all()
    return [
        {
            "id": log.id,
            "application_id": log.application_id,
            "application_name": log.application.name if log.application else None,
            "job_id": log.job_id,
            "check_type": log.check_type,
            "result": log.result,
            "details": log.details,
            "checked_at": log.checked_at,
        }
        for log in logs
    ]


@router.get("/suggestions")
def list_suggestions(
    limit: int = Query(default=50, ge=1, le=200),
    db: Session = Depends(get_db),
):
    suggestions = db.scalars(
        select(Suggestion).order_by(Suggestion.created_at.desc()).limit(limit)
    ).all()
    return [
        {
            "id": suggestion.id,
            "repository_url": suggestion.repository_url,
            "repository_full_name": suggestion.repository_full_name,
            "note": suggestion.note,
            "status": suggestion.status,
            "reason": suggestion.reason,
            "application_id": suggestion.application_id,
            "created_at": suggestion.created_at,
        }
        for suggestion in suggestions
    ]


@router.get("/comments")
def list_comments(
    visibility: str = Query(default="all", pattern="^(all|visible|hidden)$"),
    limit: int = Query(default=100, ge=1, le=200),
    db: Session = Depends(get_db),
):
    query = select(Comment).order_by(Comment.created_at.desc()).limit(limit)
    if visibility == "visible":
        query = query.where(Comment.is_hidden.is_(False))
    elif visibility == "hidden":
        query = query.where(Comment.is_hidden.is_(True))
    comments = db.scalars(query).all()
    return [
        {
            "id": comment.id,
            "application_id": comment.application_id,
            "application_name": comment.application.name if comment.application else None,
            "application_slug": comment.application.slug if comment.application else None,
            "author": comment.author_name,
            "body": comment.body,
            "is_hidden": comment.is_hidden,
            "created_at": comment.created_at,
        }
        for comment in comments
    ]


@router.post("/comments/{comment_id}/moderate")
def moderate_comment(
    comment_id: int,
    payload: CommentModeration,
    db: Session = Depends(get_db),
):
    comment = db.get(Comment, comment_id)
    if comment is None:
        raise HTTPException(status_code=404, detail="Comment not found.")
    comment.is_hidden = payload.hidden
    db.commit()
    return {"id": comment.id, "is_hidden": comment.is_hidden}
