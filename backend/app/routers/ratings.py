from __future__ import annotations

import hashlib
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import Application, Rating
from ..schemas import RatingCreate, RatingSummaryOut
from ..services.ratings import summarize_ratings

router = APIRouter(prefix="/api/apps", tags=["ratings"])

_WINDOW_SECONDS = 600
_MAX_PER_WINDOW = 20
_allowed_sources = {"app_page", "download_prompt"}
_attempts: dict[str, deque[float]] = defaultdict(deque)


def _enforce_rating_limit(request: Request) -> None:
    key = request.client.host if request.client else "unknown"
    now = time.monotonic()
    bucket = _attempts[key]
    while bucket and now - bucket[0] > _WINDOW_SECONDS:
        bucket.popleft()
    if len(bucket) >= _MAX_PER_WINDOW:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many ratings from this address. Try again later.",
        )
    bucket.append(now)


def _published_app(db: Session, slug: str) -> Application:
    app = db.scalar(
        select(Application).where(
            Application.slug == slug,
            Application.verification_status == "published",
        )
    )
    if app is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Application not found.")
    return app


@router.get("/{slug}/ratings", response_model=RatingSummaryOut)
def get_ratings(
    slug: str,
    client_id: str | None = Query(default=None, min_length=8, max_length=64, pattern=r"^[A-Za-z0-9_-]+$"),
    db: Session = Depends(get_db),
):
    app = _published_app(db, slug)
    ratings = db.scalars(select(Rating).where(Rating.application_id == app.id)).all()
    user_rating = None
    if client_id:
        user_rating = next(
            (rating.score for rating in ratings if rating.client_id == client_id),
            None,
        )
    return summarize_ratings(ratings, user_rating=user_rating)


@router.post("/{slug}/ratings", response_model=RatingSummaryOut)
def submit_rating(
    slug: str,
    payload: RatingCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    _enforce_rating_limit(request)
    app = _published_app(db, slug)

    feedback = " ".join((payload.feedback or "").split())[:1000].strip() or None
    source = payload.source if payload.source in _allowed_sources else "app_page"
    ip = request.client.host if request.client else "unknown"
    ip_hash = hashlib.sha256(f"{ip}:{settings.admin_api_token}".encode()).hexdigest()[:32]

    existing = None
    if payload.client_id:
        existing = db.scalar(
            select(Rating).where(
                Rating.application_id == app.id,
                Rating.client_id == payload.client_id,
            )
        )

    if existing is not None:
        existing.score = payload.score
        existing.feedback = feedback
        existing.source = source
        existing.ip_hash = ip_hash
        rating = existing
        message = "Your rating was updated. Thank you!"
    else:
        rating = Rating(
            application_id=app.id,
            score=payload.score,
            feedback=feedback,
            client_id=payload.client_id,
            source=source,
            ip_hash=ip_hash,
        )
        db.add(rating)
        message = "Thanks for rating this app."

    db.commit()
    db.refresh(rating)

    ratings = db.scalars(select(Rating).where(Rating.application_id == app.id)).all()
    summary = summarize_ratings(ratings, user_rating=rating.score)
    summary["message"] = message
    return summary
