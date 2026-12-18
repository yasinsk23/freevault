from __future__ import annotations

from collections.abc import Iterable
from typing import Any


def summarize_ratings(
    ratings: Iterable[Any],
    user_rating: int | None = None,
) -> dict:
    """Build an aggregate rating summary from :class:`Rating` rows.

    Averages are rounded to two decimals and never invented: when there are no
    ratings the average stays ``None`` instead of showing a default score.
    """
    distribution = {str(score): 0 for score in range(1, 6)}
    total = 0
    count = 0
    for rating in ratings:
        score = int(rating.score)
        if score < 1 or score > 5:
            continue
        distribution[str(score)] += 1
        total += score
        count += 1
    return {
        "average": round(total / count, 2) if count else None,
        "count": count,
        "distribution": distribution,
        "user_rating": user_rating,
    }


def rating_stats(ratings: Iterable[Any]) -> tuple[float | None, int]:
    summary = summarize_ratings(ratings)
    return summary["average"], summary["count"]
