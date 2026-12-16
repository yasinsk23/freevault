from __future__ import annotations

import time
from collections import defaultdict, deque

from fastapi import APIRouter, Depends, HTTPException, Request, status
from sqlalchemy.orm import Session

from ..database import get_db
from ..schemas import SuggestionOut, SuggestionReceipt, SuggestionRequest
from ..services.suggestions import (
    SuggestionError,
    SuggestionInputError,
    suggestion_receipt,
    submit_suggestion,
)

router = APIRouter(prefix="/api", tags=["suggestions"])

# Suggestions are expensive (several GitHub calls) and public, so they get a
# tighter per-IP allowance than the global API limiter. This is process-local,
# which is sufficient for the single-instance deployment FreeVault targets.
_WINDOW_SECONDS = 3600
_MAX_PER_WINDOW = 5
_attempts: dict[str, deque[float]] = defaultdict(deque)


def _enforce_suggestion_limit(request: Request) -> None:
    key = request.client.host if request.client else "unknown"
    now = time.monotonic()
    bucket = _attempts[key]
    while bucket and now - bucket[0] > _WINDOW_SECONDS:
        bucket.popleft()
    if len(bucket) >= _MAX_PER_WINDOW:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many suggestions from this address. Try again later.",
        )
    bucket.append(now)


@router.post("/suggestions", response_model=SuggestionOut)
async def create_suggestion(
    payload: SuggestionRequest,
    request: Request,
    db: Session = Depends(get_db),
):
    _enforce_suggestion_limit(request)
    try:
        return await submit_suggestion(
            db, repository=payload.repository, note=payload.note
        )
    except SuggestionInputError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
    except SuggestionError as exc:
        raise HTTPException(status_code=status.HTTP_502_BAD_GATEWAY, detail=str(exc)) from exc


@router.get("/suggestions/{suggestion_id}", response_model=SuggestionReceipt)
def get_suggestion_receipt(suggestion_id: int, db: Session = Depends(get_db)):
    """Public receipt lookup for a previously submitted repository."""
    receipt = suggestion_receipt(db, suggestion_id)
    if receipt is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Suggestion not found.")
    return receipt
