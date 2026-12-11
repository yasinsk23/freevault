import re
import unicodedata
from datetime import datetime, timezone
from urllib.parse import urlparse


def utc_now() -> datetime:
    return datetime.now(timezone.utc)


def as_utc(value: datetime | None) -> datetime | None:
    if value is None:
        return None
    if value.tzinfo is None:
        return value.replace(tzinfo=timezone.utc)
    return value.astimezone(timezone.utc)


def slugify(value: str) -> str:
    ascii_value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode()
    slug = re.sub(r"[^a-z0-9]+", "-", ascii_value.lower()).strip("-")
    return re.sub(r"-{2,}", "-", slug) or "application"


def canonicalize_repository_url(value: str) -> str:
    """Normalise known repository URLs so duplicate detection is reliable."""
    cleaned = value.strip()
    if cleaned.endswith(".git"):
        cleaned = cleaned[:-4]
    cleaned = cleaned.rstrip("/")
    parsed = urlparse(cleaned)
    host = (parsed.hostname or "").lower()
    if host in {"www.github.com", "github.com"}:
        path = parsed.path.strip("/").lower()
        return f"https://github.com/{path}"
    if host in {"www.gitlab.com", "gitlab.com"}:
        path = parsed.path.strip("/").lower()
        return f"https://gitlab.com/{path}"
    return cleaned


def parse_github_url(value: str) -> tuple[str, str] | None:
    parsed = urlparse(value.strip())
    if (parsed.hostname or "").lower() not in {"github.com", "www.github.com"}:
        return None
    segments = [segment for segment in parsed.path.split("/") if segment]
    if len(segments) < 2:
        return None
    owner = segments[0]
    name = re.sub(r"\.git$", "", segments[1])
    return owner, name


def needs_license_revalidation(license_checked_at: datetime | None, days: int = 7) -> bool:
    checked = as_utc(license_checked_at)
    if checked is None:
        return True
    return (utc_now() - checked).days >= days


def truncate(value: str, length: int = 300) -> str:
    value = value.strip()
    if len(value) <= length:
        return value
    return value[: length - 1].rstrip() + "…"
