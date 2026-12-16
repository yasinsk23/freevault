"""Discovery endpoints added for FreeVault 2.0: Release Radar, alternatives, compare."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Application, Category, Platform, Release, Tag
from ..schemas import (
    AlternativeGroup,
    CompareResponse,
    ReleaseFeed,
    ReleaseFeedItem,
)
from ..serializers import app_card, compared_app
from ..services.alternatives import build_alternative_groups
from ..services.search import total_pages


router = APIRouter(prefix="/api", tags=["discovery"])


def release_feed_item(release: Release, application: Application) -> dict:
    notes = release.notes
    if notes and len(notes) > 320:
        notes = notes[:317].rstrip() + "…"
    return {
        "id": release.id,
        "version": release.version,
        "release_url": release.release_url,
        "published_at": release.published_at,
        "fetched_at": release.fetched_at,
        "notes": notes,
        "application": app_card(application),
    }


@router.get("/releases", response_model=ReleaseFeed)
def release_radar(
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=60),
    q: str = Query(default="", max_length=120),
    category: str | None = None,
    platform: str | None = None,
    since_days: int | None = Query(default=None, ge=1, le=3650),
    db: Session = Depends(get_db),
):
    """Chronological feed of monitored releases across published applications."""
    filters = [Application.verification_status == "published"]
    normalized_query = q.strip()
    if normalized_query:
        for token in normalized_query.split():
            like = f"%{token}%"
            filters.append(
                or_(
                    Application.name.ilike(like),
                    Application.short_description.ilike(like),
                    Release.version.ilike(like),
                    Application.tags.any(Tag.tag_name.ilike(like)),
                )
            )
    if category:
        filters.append(Application.category.has(Category.slug == category))
    if platform:
        filters.append(Application.platforms.any(Platform.slug == platform))
    if since_days:
        cutoff = datetime.now(timezone.utc) - timedelta(days=since_days)
        filters.append(
            or_(
                Release.published_at >= cutoff,
                (Release.published_at.is_(None)) & (Release.fetched_at >= cutoff),
            )
        )

    count_stmt = (
        select(func.count(Release.id))
        .select_from(Release)
        .join(Application, Release.application_id == Application.id)
        .where(*filters)
    )
    total = int(db.scalar(count_stmt) or 0)

    stmt = (
        select(Release, Application)
        .join(Application, Release.application_id == Application.id)
        .where(*filters)
        .order_by(
            Release.published_at.desc().nulls_last(),
            Release.fetched_at.desc(),
            Release.id.desc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = db.execute(stmt).unique().all()
    items = [release_feed_item(release, application) for release, application in rows]

    return {
        "items": items,
        "page": page,
        "page_size": page_size,
        "total": total,
        "total_pages": total_pages(total, page_size),
        "generated_at": datetime.now(timezone.utc),
    }


@router.get("/alternatives", response_model=list[AlternativeGroup])
def alternatives_overview(db: Session = Depends(get_db)):
    """Curated paid-to-open switch list with real tag-matched apps."""
    return build_alternative_groups(db)


@router.get("/compare", response_model=CompareResponse)
def compare_apps(
    slugs: str = Query(..., max_length=400, description="Comma-separated app slugs (2-4)."),
    db: Session = Depends(get_db),
):
    """Side-by-side facts for two to four published applications."""
    requested: list[str] = []
    for raw in slugs.split(","):
        slug = raw.strip()
        if slug and slug not in requested:
            requested.append(slug)
    if len(requested) < 2:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="Choose at least two applications to compare.",
        )
    if len(requested) > 4:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="You can compare up to four applications at a time.",
        )

    applications = {
        app.slug: app
        for app in db.scalars(
            select(Application).where(
                Application.verification_status == "published",
                Application.slug.in_(requested),
            )
        )
        .unique()
        .all()
    }
    ordered = [applications[slug] for slug in requested if slug in applications]
    if len(ordered) < 2:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="At least two of those applications could not be found in the published catalog.",
        )

    def shared(values: list[set[str]]) -> list[str]:
        if not values:
            return []
        common = set.intersection(*values)
        return sorted(common)

    tag_lookup: dict[str, str] = {}
    for app in ordered:
        for tag in app.tags:
            tag_lookup.setdefault(tag.tag_name.lower(), tag.tag_name)
    shared_tag_keys = set.intersection(
        *[{tag.tag_name.lower() for tag in app.tags} for app in ordered]
    )

    return {
        "items": [compared_app(app) for app in ordered],
        "shared_platforms": shared(
            [{platform.name for platform in app.platforms} for app in ordered]
        ),
        "shared_software_types": shared(
            [set(app.software_types or []) for app in ordered]
        ),
        "shared_tags": sorted(tag_lookup[key] for key in shared_tag_keys),
    }
