from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..database import get_db
from ..models import Application, Category, License, Platform
from ..schemas import CategoryOut, LicenseOut, PlatformOut
from ..services.health import HEALTH_LABELS, HEALTH_RULES
from ..services.ratings import rating_stats
from ..services.search import SOFTWARE_TYPES, category_counts
from ..serializers import category_summary


router = APIRouter(prefix="/api", tags=["catalog"])

HEALTH_OPTIONS = [
    {"slug": key, "name": label, "description": HEALTH_RULES[key]}
    for key, label in HEALTH_LABELS.items()
]


def _category_top_apps(db: Session, limit: int = 5) -> dict[int, list[dict]]:
    """Pick real catalog apps to represent each category with a tiny logo.

    Selection uses only recorded data: apps with ratings first (highest average
    and most ratings), then featured status and GitHub stars. No popularity or
    download counts are invented.
    """
    apps = db.scalars(
        select(Application)
        .where(Application.verification_status == "published")
        .order_by(Application.is_featured.desc(), Application.stars.desc(), Application.name)
    ).unique().all()
    grouped: dict[int, list[tuple[tuple, Application, float | None, int]]] = {}
    for app in apps:
        average, count = rating_stats(app.ratings or [])
        rank = (
            0 if count else 1,
            -(average or 0),
            -count,
            -app.stars if app.stars is not None else 0,
            app.name.lower(),
        )
        grouped.setdefault(app.category_id, []).append((rank, app, average, count))
    result: dict[int, list[dict]] = {}
    for category_id, items in grouped.items():
        items.sort(key=lambda item: item[0])
        result[category_id] = [
            {
                "id": app.id,
                "name": app.name,
                "slug": app.slug,
                "repository_url": app.repository_url,
                "website_url": app.website_url,
                "logo_url": None,
                "rating_average": average,
                "rating_count": count,
            }
            for _, app, average, count in items[:limit]
        ]
    return result


@router.get("/categories", response_model=list[CategoryOut])
def list_categories(db: Session = Depends(get_db)):
    counts = category_counts(db)
    top_apps = _category_top_apps(db)
    categories = db.scalars(select(Category).order_by(Category.sort_order, Category.name)).all()
    return [
        {
            **category_summary(category),
            "description": category.description,
            "application_count": counts.get(category.id, 0),
            "top_apps": top_apps.get(category.id, []),
        }
        for category in categories
    ]


@router.get("/categories/{slug}")
def category_details(slug: str, db: Session = Depends(get_db)):
    category = db.scalar(select(Category).where(Category.slug == slug))
    if category is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Category not found.")
    count = db.scalar(
        select(func.count(Application.id)).where(
            Application.category_id == category.id,
            Application.verification_status == "published",
        )
    )
    return {**category_summary(category), "description": category.description, "application_count": count or 0}


@router.get("/licenses", response_model=list[LicenseOut])
def list_licenses(db: Session = Depends(get_db)):
    licenses = db.scalars(
        select(License)
        .where(License.applications.any(Application.verification_status == "published"))
        .order_by(License.spdx_id)
    ).all()
    return [
        {
            "id": license_obj.id,
            "spdx_id": license_obj.spdx_id,
            "name": license_obj.name,
            "osi_approved": license_obj.osi_approved,
            "url": license_obj.url,
            "policy_notes": license_obj.policy_notes,
        }
        for license_obj in licenses
    ]


@router.get("/platforms", response_model=list[PlatformOut])
def list_platforms(db: Session = Depends(get_db)):
    platforms = db.scalars(
        select(Platform)
        .where(Platform.applications.any(Application.verification_status == "published"))
        .order_by(Platform.sort_order)
    ).all()
    return [{"id": platform.id, "name": platform.name, "slug": platform.slug} for platform in platforms]


@router.get("/filters")
def filter_options(db: Session = Depends(get_db)):
    counts = category_counts(db)
    categories = db.scalars(select(Category).order_by(Category.sort_order)).all()
    licenses = db.scalars(
        select(License)
        .where(License.applications.any(Application.verification_status == "published"))
        .order_by(License.spdx_id)
    ).all()
    platforms = db.scalars(
        select(Platform)
        .where(Platform.applications.any(Application.verification_status == "published"))
        .order_by(Platform.sort_order)
    ).all()
    return {
        "categories": [
            {
                **category_summary(category),
                "description": category.description,
                "count": counts.get(category.id, 0),
            }
            for category in categories
        ],
        "platforms": [
            {"name": platform.name, "slug": platform.slug} for platform in platforms
        ],
        "licenses": [
            {
                "spdx_id": license_obj.spdx_id,
                "name": license_obj.name,
                "osi_approved": license_obj.osi_approved,
            }
            for license_obj in licenses
        ],
        "software_types": SOFTWARE_TYPES,
        "health": HEALTH_OPTIONS,
    }
