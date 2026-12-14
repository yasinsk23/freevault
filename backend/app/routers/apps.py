from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Application, Release
from ..schemas import AppDetail, AppList, InstallerList, ReleaseOut, SearchResults
from ..serializers import app_card, app_detail, installer_out
from ..services.installers import public_installers
from ..services.search import (
    SearchParams,
    get_application,
    get_similar_applications,
    search_applications,
    total_pages,
)


router = APIRouter(prefix="/api/apps", tags=["applications"])


def _list_payload(items, total: int, page: int, page_size: int) -> dict:
    return {
        "items": [app_card(item) for item in items],
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages(total, page_size),
    }


@router.get("", response_model=AppList)
def list_apps(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=60),
    q: str = Query(default="", max_length=200),
    category: str | None = None,
    platform: str | None = None,
    license: str | None = None,
    software_type: str | None = None,
    health: str | None = None,
    sort: str = Query(default="featured"),
    db: Session = Depends(get_db),
):
    params = SearchParams(
        q=q,
        category=category,
        platform=platform,
        license=license,
        software_type=software_type,
        health=health,
        sort=sort,
        page=page,
        page_size=page_size,
    )
    items, total = search_applications(db, params)
    return _list_payload(items, total, page, page_size)


@router.get("/search", response_model=SearchResults)
def search(
    q: str = Query(default="", max_length=200),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=12, ge=1, le=60),
    category: str | None = None,
    platform: str | None = None,
    license: str | None = None,
    software_type: str | None = None,
    health: str | None = None,
    sort: str = Query(default="featured"),
    db: Session = Depends(get_db),
):
    params = SearchParams(
        q=q,
        category=category,
        platform=platform,
        license=license,
        software_type=software_type,
        health=health,
        sort=sort,
        page=page,
        page_size=page_size,
    )
    items, total = search_applications(db, params)
    return {
        "results": [app_card(item) for item in items],
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages(total, page_size),
        "query": q,
    }


@router.get("/featured", response_model=list)
def featured_apps(
    limit: int = Query(default=6, ge=1, le=12),
    db: Session = Depends(get_db),
):
    apps = db.scalars(
        select(Application)
        .where(Application.verification_status == "published", Application.is_featured.is_(True))
        .order_by(Application.stars.desc())
        .limit(limit)
    ).unique().all()
    return [app_card(app) for app in apps]


@router.get("/recent", response_model=list)
def recent_apps(
    limit: int = Query(default=8, ge=1, le=20),
    db: Session = Depends(get_db),
):
    apps = db.scalars(
        select(Application)
        .where(Application.verification_status == "published")
        .order_by(Application.discovered_at.desc())
        .limit(limit)
    ).unique().all()
    return [app_card(app) for app in apps]


@router.get("/updated", response_model=list)
def recently_updated_apps(
    limit: int = Query(default=8, ge=1, le=20),
    db: Session = Depends(get_db),
):
    apps = db.scalars(
        select(Application)
        .where(Application.verification_status == "published")
        .order_by(Application.release_date.desc().nulls_last(), Application.updated_at.desc())
        .limit(limit)
    ).unique().all()
    return [app_card(app) for app in apps]


@router.get("/{slug}", response_model=AppDetail)
def app_details(slug: str, db: Session = Depends(get_db)):
    application = get_application(db, slug)
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    similar = get_similar_applications(db, application)
    return app_detail(application, similar)


@router.get("/{slug}/releases", response_model=list[ReleaseOut])
def release_history(slug: str, db: Session = Depends(get_db)):
    application = get_application(db, slug)
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    releases = db.scalars(
        select(Release)
        .where(Release.application_id == application.id)
        .order_by(Release.published_at.desc().nulls_last(), Release.fetched_at.desc())
    ).all()
    return [
        {
            "id": release.id,
            "version": release.version,
            "release_url": release.release_url,
            "published_at": release.published_at,
            "fetched_at": release.fetched_at,
            "notes": release.notes,
        }
        for release in releases
    ]


@router.get("/{slug}/installers", response_model=InstallerList)
def app_installers(slug: str, db: Session = Depends(get_db)):
    application = get_application(db, slug)
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    items = [installer_out(asset) for asset in public_installers(application)]
    return {"items": items, "total": len(items)}


@router.get("/{slug}/alternatives", response_model=list)
def alternatives(slug: str, db: Session = Depends(get_db)):
    application = get_application(db, slug)
    if application is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    return [app_card(item) for item in get_similar_applications(db, application, limit=6)]
