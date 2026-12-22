"""Export a public, static catalogue snapshot for the Cloudflare frontend.

The snapshot is intentionally built from the same serializers as the public
API. It contains no admin data, secrets, moderation notes, or private installer
storage details. Run from the repository root with a seeded database:

    DATABASE_URL=sqlite:///./backend/freevault.db \
        .venv/Scripts/python.exe backend/scripts/export_catalog_snapshot.py

On Windows PowerShell:

    $env:DATABASE_URL="sqlite:///./backend/freevault.db"
    .\\.venv\\Scripts\\python.exe backend/scripts/export_catalog_snapshot.py
"""

from __future__ import annotations

import argparse
import json
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

PROJECT_DIR = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(PROJECT_DIR / "backend"))

from sqlalchemy import func, select

from app.database import SessionLocal, init_db
from app.models import Application, Category
from app.routers.categories import filter_options, list_categories
from app.serializers import app_card, app_detail
from app.services.alternatives import build_alternative_groups
from app.services.search import get_similar_applications

OUTPUT_DIR = PROJECT_DIR / "frontend" / "public" / "data"


def _apps(db, limit: int | None = None):
    stmt = (
        select(Application)
        .where(Application.verification_status == "published")
        .order_by(Application.is_featured.desc(), Application.stars.desc(), Application.name)
    )
    if limit:
        stmt = stmt.limit(limit)
    return list(db.scalars(stmt).unique().all())


def build_snapshot() -> tuple[dict, dict]:
    init_db()
    with SessionLocal() as db:
        all_apps = _apps(db)
        featured = _apps(db, 6)
        recent = list(
            db.scalars(
                select(Application)
                .where(Application.verification_status == "published")
                .order_by(Application.discovered_at.desc())
                .limit(6)
            )
            .unique()
            .all()
        )
        updated = list(
            db.scalars(
                select(Application)
                .where(Application.verification_status == "published")
                .order_by(
                    Application.release_date.desc().nulls_last(),
                    Application.updated_at.desc(),
                )
                .limit(6)
            )
            .unique()
            .all()
        )
        categories = list_categories(db)
        filters = filter_options(db)
        alternatives = build_alternative_groups(db)
        total = int(
            db.scalar(
                select(func.count(Application.id)).where(
                    Application.verification_status == "published"
                )
            )
            or 0
        )
        categories_count = int(db.scalar(select(func.count(Category.id))) or 0)
        generated_at = datetime.now(timezone.utc).isoformat()

        catalog = {
            "published": total,
            "quarantined": 0,
            "rejected": 0,
            "categories": categories_count,
        }
        summary = {
            "generated_at": generated_at,
            "source": "freevault-api-snapshot",
            "catalog": catalog,
            "categories": categories,
            "filters": filters,
            "featured": [app_card(app) for app in featured],
            "recent": [app_card(app) for app in recent],
            "updated": [app_card(app) for app in updated],
            "alternatives": alternatives,
            "releases": {"items": [], "total": 0},
        }

        details = []
        for app in all_apps:
            data = app_detail(app, get_similar_applications(db, app, limit=3))
            details.append(data)
        full = {
            "generated_at": generated_at,
            "source": "freevault-api-snapshot",
            "catalog": catalog,
            "categories": categories,
            "filters": filters,
            "alternatives": alternatives,
            "releases": {"items": [], "total": 0},
            "apps": details,
        }
        return summary, full


def _get(url: str, timeout: float = 180.0):
    request = urllib.request.Request(
        url,
        headers={
            "Accept": "application/json",
            "User-Agent": "FreeVaultCatalogSnapshot/1.0",
        },
    )
    with urllib.request.urlopen(request, timeout=timeout) as response:
        return json.loads(response.read().decode("utf-8"))


def build_snapshot_from_api(api_url: str) -> tuple[dict, dict]:
    """Use the deployed public API so the snapshot matches production exactly."""
    base = api_url.rstrip("/")
    health = _get(f"{base}/api/health")
    categories = _get(f"{base}/api/categories")
    filters = _get(f"{base}/api/filters")
    featured = _get(f"{base}/api/apps/featured?limit=6")
    recent = _get(f"{base}/api/apps/recent?limit=6")
    updated = _get(f"{base}/api/apps/updated?limit=6")
    alternatives = _get(f"{base}/api/alternatives")
    releases = _get(f"{base}/api/releases?page_size=15")

    apps = []
    page = 1
    while True:
        payload = _get(f"{base}/api/apps?page={page}&page_size=60&sort=name")
        apps.extend(payload.get("items", []))
        if page >= payload.get("total_pages", 1):
            break
        page += 1

    # Make the snapshot self-contained even if the live backend predates the
    # category logo field: derive real top apps from the card data.
    by_category: dict[str, list[dict]] = {}
    for app in apps:
        slug = (app.get("category") or {}).get("slug")
        if slug:
            by_category.setdefault(slug, []).append(app)
    for category in categories:
        if category.get("top_apps"):
            continue
        candidates = sorted(
            by_category.get(category["slug"], []),
            key=lambda app: (
                0 if app.get("rating_count") else 1,
                -(app.get("rating_average") or 0),
                -(app.get("rating_count") or 0),
                0 if app.get("is_featured") else 1,
                -(app.get("stars") or 0),
                (app.get("name") or "").lower(),
            ),
        )
        category["top_apps"] = [
            {
                "id": app["id"],
                "name": app["name"],
                "slug": app["slug"],
                "repository_url": app.get("repository_url"),
                "website_url": app.get("website_url"),
                "logo_url": None,
                "rating_average": app.get("rating_average"),
                "rating_count": app.get("rating_count", 0),
            }
            for app in candidates[:5]
        ]

    generated_at = datetime.now(timezone.utc).isoformat()
    catalog = health.get("catalog", {})
    summary = {
        "generated_at": generated_at,
        "source": base,
        "catalog": catalog,
        "categories": categories,
        "filters": filters,
        "featured": featured,
        "recent": recent,
        "updated": updated,
        "alternatives": alternatives,
        "releases": releases,
    }
    full = {
        "generated_at": generated_at,
        "source": base,
        "catalog": catalog,
        "categories": categories,
        "filters": filters,
        "alternatives": alternatives,
        "releases": releases,
        "apps": apps,
    }
    return summary, full


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument(
        "--api-url",
        help="Export from a running public API (recommended for production snapshots).",
    )
    args = parser.parse_args()

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    if args.api_url:
        summary, full = build_snapshot_from_api(args.api_url)
    else:
        summary, full = build_snapshot()
    compact = {"ensure_ascii": False, "separators": (",", ":"), "default": str}
    (OUTPUT_DIR / "catalogue-summary.json").write_text(
        json.dumps(summary, **compact), encoding="utf-8"
    )
    (OUTPUT_DIR / "catalogue.json").write_text(
        json.dumps(full, **compact), encoding="utf-8"
    )
    print(
        f"Wrote {len(full['apps'])} applications to "
        f"{OUTPUT_DIR / 'catalogue.json'} and summary for {summary['catalog']['published']} apps."
    )


if __name__ == "__main__":
    main()
