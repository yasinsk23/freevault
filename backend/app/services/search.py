from __future__ import annotations

from dataclasses import dataclass
from typing import Iterable

from sqlalchemy import String, case, cast, func, or_, select
from sqlalchemy.orm import Session

from ..models import Application, Category, License, Platform, Tag


SOFTWARE_TYPES = {
    "desktop": "Desktop application",
    "web": "Browser-based application",
    "mobile": "Mobile application",
    "cli": "Command-line tool",
    "library": "Library or framework",
    "self-hosted": "Self-hosted application",
}

SORT_OPTIONS = {"featured", "popular", "relevance", "newest", "updated", "name"}


@dataclass
class SearchParams:
    q: str = ""
    category: str | None = None
    platform: str | None = None
    license: str | None = None
    software_type: str | None = None
    health: str | None = None
    sort: str = "featured"
    page: int = 1
    page_size: int = 12


def _search_condition(token: str):
    like = f"%{token.strip()}%"
    return or_(
        Application.name.ilike(like),
        Application.short_description.ilike(like),
        Application.description.ilike(like),
        Application.category.has(
            or_(Category.name.ilike(like), Category.slug.ilike(like), Category.description.ilike(like))
        ),
        Application.license.has(
            or_(License.spdx_id.ilike(like), License.name.ilike(like))
        ),
        Application.tags.any(Tag.tag_name.ilike(like)),
        Application.platforms.any(Platform.name.ilike(like)),
        cast(Application.software_types, String).ilike(like),
    )


def _apply_filters(stmt, params: SearchParams):
    stmt = stmt.where(Application.verification_status == "published")
    normalized_query = params.q.strip()
    if normalized_query:
        for token in normalized_query.split():
            if token:
                stmt = stmt.where(_search_condition(token))

    if params.category:
        stmt = stmt.where(Application.category.has(Category.slug == params.category))
    if params.platform:
        stmt = stmt.where(Application.platforms.any(Platform.slug == params.platform))
    if params.license:
        stmt = stmt.where(Application.license.has(License.spdx_id == params.license))
    if params.health:
        stmt = stmt.where(Application.health_status == params.health)
    if params.software_type:
        type_label = SOFTWARE_TYPES.get(params.software_type, params.software_type)
        stmt = stmt.where(cast(Application.software_types, String).ilike(f'%"{type_label}"%'))
    return stmt


def _apply_sort(stmt, sort: str, query: str = ""):
    sort = sort if sort in SORT_OPTIONS else "featured"
    if sort == "relevance":
        term = query.strip()
        if term:
            like = f"%{term}%"
            return stmt.order_by(
                case(
                    (Application.name.ilike(like), 0),
                    (Application.tags.any(Tag.tag_name.ilike(like)), 1),
                    (Application.category.has(Category.name.ilike(like)), 2),
                    else_=3,
                ),
                Application.is_featured.desc(),
                Application.stars.desc(),
                Application.name.asc(),
            )
        sort = "featured"
    if sort == "popular":
        return stmt.order_by(Application.stars.desc(), Application.name.asc())
    if sort == "newest":
        return stmt.order_by(Application.discovered_at.desc(), Application.name.asc())
    if sort == "updated":
        return stmt.order_by(
            Application.release_date.desc().nulls_last(),
            Application.updated_at.desc(),
            Application.name.asc(),
        )
    if sort == "name":
        return stmt.order_by(Application.name.asc())
    return stmt.order_by(
        Application.is_featured.desc(),
        Application.stars.desc(),
        Application.name.asc(),
    )


def search_applications(db: Session, params: SearchParams) -> tuple[list[Application], int]:
    page = max(1, params.page)
    page_size = max(1, min(params.page_size, 60))

    count_stmt = _apply_filters(select(func.count(Application.id)), params)
    total = int(db.scalar(count_stmt) or 0)

    stmt = _apply_filters(select(Application), params)
    stmt = _apply_sort(stmt, params.sort, params.q).offset((page - 1) * page_size).limit(page_size)
    items = list(db.scalars(stmt).unique().all())
    return items, total


def total_pages(total: int, page_size: int) -> int:
    if total <= 0:
        return 0
    return (total + page_size - 1) // page_size


def get_application(db: Session, slug: str, *, published_only: bool = True) -> Application | None:
    stmt = select(Application).where(Application.slug == slug)
    if published_only:
        stmt = stmt.where(Application.verification_status == "published")
    return db.scalars(stmt).unique().first()


def get_similar_applications(
    db: Session, application: Application, *, limit: int = 4
) -> list[Application]:
    candidates = list(
        db.scalars(
            select(Application)
            .where(
                Application.verification_status == "published",
                Application.id != application.id,
            )
            .order_by(Application.stars.desc())
            .limit(40)
        )
        .unique()
        .all()
    )
    app_tags = {tag.slug for tag in application.tags}
    app_platforms = {platform.slug for platform in application.platforms}
    app_types = set(application.software_types or [])

    def score(candidate: Application) -> tuple[int, int, int]:
        shared_tags = len(app_tags & {tag.slug for tag in candidate.tags})
        shared_platforms = len(app_platforms & {platform.slug for platform in candidate.platforms})
        same_category = 1 if candidate.category_id == application.category_id else 0
        same_type = len(app_types & set(candidate.software_types or []))
        return (
            same_category * 5 + shared_tags * 2 + shared_platforms + same_type,
            candidate.stars,
            candidate.id,
        )

    ranked = sorted(candidates, key=score, reverse=True)
    return [item for item in ranked if score(item)[0] > 0][:limit]


def category_counts(db: Session, *, published_only: bool = True) -> dict[int, int]:
    stmt = select(Application.category_id, func.count(Application.id)).group_by(
        Application.category_id
    )
    if published_only:
        stmt = stmt.where(Application.verification_status == "published")
    return {category_id: count for category_id, count in db.execute(stmt).all()}


def software_type_options() -> Iterable[dict[str, str]]:
    return [{"slug": slug, "name": name} for slug, name in SOFTWARE_TYPES.items()]
