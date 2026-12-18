from __future__ import annotations

import logging
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from .config import PROJECT_DIR, settings
from .database import get_db, init_db, session_scope
from .installer_seed import seed_installers
from .middleware import RateLimitMiddleware, SecurityHeadersMiddleware
from .models import Application, Category
from .routers import admin, apps, categories, comments, discover, installers, ratings, suggestions
from .schemas import HealthResponse
from .seed import seed_database
from .workers.scheduler import start_scheduler, stop_scheduler


logging.basicConfig(
    level=logging.DEBUG if settings.debug else logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("freevault")


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    if settings.is_production and settings.admin_api_token == "freevault-local-admin":
        raise RuntimeError(
            "ADMIN_API_TOKEN must be changed before running FreeVault in production."
        )
    if settings.seed_demo_data:
        with session_scope() as db:
            summary = seed_database(db)
            if summary["created"]:
                logger.info("Seeded %s curated applications", summary["created"])
        if settings.seed_installer_assets:
            with session_scope() as db:
                installers = seed_installers(db)
                if installers["created"]:
                    logger.info("Seeded %s verified installer mirrors", installers["created"])
    if settings.enable_scheduler:
        start_scheduler()
    logger.info(
        "FreeVault API started (%s) with %s applications",
        settings.environment,
        _catalog_count(),
    )
    yield
    stop_scheduler()


def _catalog_count() -> int:
    try:
        with session_scope() as db:
            return int(db.scalar(select(func.count(Application.id))) or 0)
    except Exception:
        return 0


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "FreeVault discovers, verifies, and maintains a beginner-friendly catalog of "
        "free and open-source software. Public APIs are read-only; administrative "
        "endpoints require a bearer token."
    ),
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# Add in reverse execution order: CORS must be the outermost layer.
app.add_middleware(RateLimitMiddleware)
app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_origin_regex=settings.allowed_origin_regex or None,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
    expose_headers=["X-Request-ID"],
    max_age=600,
)

app.include_router(apps.router)
app.include_router(discover.router)
app.include_router(installers.router)
app.include_router(installers.admin_router)
app.include_router(comments.router)
app.include_router(ratings.router)
app.include_router(categories.router)
app.include_router(suggestions.router)
app.include_router(admin.router)


@app.middleware("http")
async def add_request_id(request: Request, call_next):
    import uuid

    request_id = request.headers.get("X-Request-ID") or uuid.uuid4().hex[:16]
    response = await call_next(request)
    response.headers["X-Request-ID"] = request_id
    if request.url.path.startswith("/api"):
        logger.info(
            "%s %s -> %s [%s]",
            request.method,
            request.url.path,
            response.status_code,
            request_id,
        )
    return response


@app.get("/api/health", response_model=HealthResponse, tags=["system"])
def health(db: Session = Depends(get_db)):
    try:
        db.execute(text("SELECT 1"))
        database = "ok"
    except Exception:
        database = "unavailable"

    published = int(
        db.scalar(
            select(func.count(Application.id)).where(Application.verification_status == "published")
        )
        or 0
    )
    quarantined = int(
        db.scalar(
            select(func.count(Application.id)).where(
                Application.verification_status == "quarantined"
            )
        )
        or 0
    )
    rejected = int(
        db.scalar(
            select(func.count(Application.id)).where(Application.verification_status == "rejected")
        )
        or 0
    )
    categories_count = int(db.scalar(select(func.count(Category.id))) or 0)
    return {
        "status": "ok" if database == "ok" else "degraded",
        "service": "FreeVault API",
        "version": settings.app_version,
        "database": database,
        "catalog": {
            "published": published,
            "quarantined": quarantined,
            "rejected": rejected,
            "categories": categories_count,
        },
        "timestamp": datetime.now(timezone.utc),
    }


@app.get("/api", tags=["system"])
def api_root():
    return {
        "name": "FreeVault API",
        "version": settings.app_version,
        "tagline": "Discover more. Pay less. Use open source.",
        "docs": "/docs",
    }


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    logger.exception("Unhandled error while serving %s", request.url.path, exc_info=exc)
    return JSONResponse(
        status_code=500,
        content={"detail": "An unexpected server error occurred. Please try again later."},
    )


# Serve the production frontend from the same origin when it has been built.
frontend_dist = (PROJECT_DIR / "frontend" / "dist").resolve()
if frontend_dist.exists():
    assets_dir = frontend_dist / "assets"
    if assets_dir.exists():
        app.mount("/assets", StaticFiles(directory=assets_dir), name="frontend-assets")

    @app.get("/", include_in_schema=False)
    async def serve_index():
        return FileResponse(frontend_dist / "index.html")

    @app.get("/{full_path:path}", include_in_schema=False)
    async def serve_spa(full_path: str):
        if full_path.startswith(("api/", "api")):
            raise HTTPException(status_code=404, detail="API endpoint not found.")
        requested = (frontend_dist / full_path).resolve()
        try:
            requested.relative_to(frontend_dist)
        except ValueError:
            raise HTTPException(status_code=404, detail="Not found.")
        if requested.is_file():
            if full_path == "sw.js":
                return FileResponse(
                    requested,
                    media_type="application/javascript",
                    headers={
                        "Cache-Control": "no-cache, no-store, must-revalidate",
                        "Service-Worker-Allowed": "/",
                    },
                )
            if full_path == "manifest.webmanifest":
                return FileResponse(
                    requested,
                    media_type="application/manifest+json",
                    headers={"Cache-Control": "no-cache"},
                )
            return FileResponse(requested)
        index = frontend_dist / "index.html"
        if index.exists():
            return FileResponse(index)
        raise HTTPException(status_code=404, detail="Frontend build not found.")
else:

    @app.get("/", include_in_schema=False)
    def root():
        return {
            "name": "FreeVault API",
            "message": "The frontend has not been built yet. Run the Vite development server or build frontend/dist.",
            "docs": "/docs",
        }
