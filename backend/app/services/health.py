"""Project-health classification with published, deterministic thresholds."""

from datetime import datetime

from ..utils import as_utc, utc_now


ACTIVE_DAYS = 90
MAINTAINED_DAYS = 365
LOW_ACTIVITY_DAYS = 730

HEALTH_RULES = {
    "active": f"Code activity within {ACTIVE_DAYS} days or a release within 180 days.",
    "maintained": f"Code or release activity within {MAINTAINED_DAYS} days.",
    "low_activity": f"Latest code or release activity is {MAINTAINED_DAYS}-{LOW_ACTIVITY_DAYS} days old.",
    "inactive": f"No code or release activity in more than {LOW_ACTIVITY_DAYS} days.",
    "archived": "The repository owner has archived the project.",
    "unknown": "Insufficient activity metadata was available for a reliable classification.",
}

HEALTH_LABELS = {
    "active": "Active",
    "maintained": "Maintained",
    "low_activity": "Low activity",
    "inactive": "Inactive",
    "archived": "Archived",
    "unknown": "Unknown",
}


def classify_health(
    *,
    is_archived: bool,
    last_activity: datetime | None,
    latest_release: datetime | None = None,
    now: datetime | None = None,
) -> str:
    if is_archived:
        return "archived"

    now = as_utc(now) or utc_now()
    activity = as_utc(last_activity)
    release = as_utc(latest_release)

    if activity is None and release is None:
        return "unknown"

    newest = max([date for date in (activity, release) if date is not None])
    age_days = (now - newest).days

    # Releases are a strong signal of active maintenance even when the code
    # commit feed is stale. Absence of releases alone is never treated as
    # abandonment.
    if age_days <= ACTIVE_DAYS:
        return "active"
    if release is not None and (now - release).days <= 180:
        return "active"
    if age_days <= MAINTAINED_DAYS:
        return "maintained"
    if age_days <= LOW_ACTIVITY_DAYS:
        return "low_activity"
    return "inactive"
