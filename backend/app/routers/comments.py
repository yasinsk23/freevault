from __future__ import annotations

import hashlib
import re
import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..models import Application, Comment
from ..schemas import CommentCreate, CommentOut

router = APIRouter(prefix="/api/apps", tags=["comments"])

_WINDOW_SECONDS = 600
_MAX_PER_WINDOW = 5
_attempts: dict[str, deque[float]] = defaultdict(deque)
_URL = re.compile(r"https?://|www\.", re.IGNORECASE)


def _enforce_comment_limit(request: Request) -> None:
    key = request.client.host if request.client else "unknown"
    now = time.monotonic()
    bucket = _attempts[key]
    while bucket and now - bucket[0] > _WINDOW_SECONDS:
        bucket.popleft()
    if len(bucket) >= _MAX_PER_WINDOW:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many comments from this address. Try again later.",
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


def _comment_out(comment: Comment) -> CommentOut:
    return CommentOut(
        id=comment.id,
        author=comment.author_name,
        body=comment.body,
        created_at=comment.created_at,
    )


@router.get("/{slug}/comments", response_model=list[CommentOut])
def list_comments(slug: str, db: Session = Depends(get_db)):
    app = _published_app(db, slug)
    comments = db.scalars(
        select(Comment)
        .where(Comment.application_id == app.id, Comment.is_hidden.is_(False))
        .order_by(Comment.created_at.desc())
        .limit(100)
    ).all()
    return [_comment_out(comment) for comment in comments]


@router.post("/{slug}/comments", response_model=CommentOut, status_code=201)
def create_comment(
    slug: str,
    payload: CommentCreate,
    request: Request,
    db: Session = Depends(get_db),
):
    _enforce_comment_limit(request)
    app = _published_app(db, slug)

    body = " ".join(payload.body.split())
    if len(body) < 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Write a few more words before posting.",
        )
    if len(_URL.findall(body)) > 2:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Please keep links to a minimum.",
        )

    author = " ".join((payload.author or "").split())[:60].strip() or "Anonymous"
    ip = request.client.host if request.client else "unknown"
    ip_hash = hashlib.sha256(f"{ip}:{settings.admin_api_token}".encode()).hexdigest()[:32]

    comment = Comment(
        application_id=app.id,
        author_name=author,
        body=body,
        ip_hash=ip_hash,
    )
    db.add(comment)
    db.commit()
    db.refresh(comment)
    return _comment_out(comment)
