from __future__ import annotations

import logging

from apscheduler.schedulers.asyncio import AsyncIOScheduler

from ..config import settings
from ..database import session_scope
from ..services.discovery import run_discovery
from ..services.health_audit import audit_health
from ..services.releases import refresh_releases


logger = logging.getLogger("freevault.scheduler")
_scheduler: AsyncIOScheduler | None = None


async def discovery_job() -> None:
    try:
        with session_scope() as db:
            result = await run_discovery(db, per_query=5)
            logger.info(
                "Scheduled discovery %s finished: %s published, %s quarantined",
                result.job_id,
                result.published,
                result.quarantined,
            )
    except Exception:
        logger.exception("Scheduled discovery failed")


async def release_job() -> None:
    try:
        with session_scope() as db:
            result = await refresh_releases(db, limit=75)
            logger.info(
                "Scheduled release refresh checked %s apps and added %s releases",
                result["checked"],
                result["new_releases"],
            )
    except Exception:
        logger.exception("Scheduled release refresh failed")


async def health_job() -> None:
    try:
        with session_scope() as db:
            result = await audit_health(db, check_official_links=True, limit=150)
            logger.info(
                "Scheduled health audit checked %s apps (%s link failures)",
                result["checked"],
                result["link_failures"],
            )
    except Exception:
        logger.exception("Scheduled health audit failed")


def start_scheduler() -> AsyncIOScheduler | None:
    global _scheduler
    if not settings.enable_scheduler or _scheduler is not None:
        return _scheduler
    scheduler = AsyncIOScheduler(timezone="UTC")
    scheduler.add_job(
        discovery_job,
        "cron",
        hour=3,
        minute=15,
        id="daily-discovery",
        max_instances=1,
        coalesce=True,
        misfire_grace_time=3600,
    )
    scheduler.add_job(
        release_job,
        "interval",
        hours=6,
        id="release-monitoring",
        max_instances=1,
        coalesce=True,
        misfire_grace_time=1800,
    )
    scheduler.add_job(
        health_job,
        "cron",
        hour=4,
        minute=30,
        id="health-audit",
        max_instances=1,
        coalesce=True,
        misfire_grace_time=3600,
    )
    scheduler.start()
    _scheduler = scheduler
    logger.info("Scheduler started with discovery, release and health jobs")
    return scheduler


def stop_scheduler() -> None:
    global _scheduler
    if _scheduler is not None:
        _scheduler.shutdown(wait=False)
        _scheduler = None
        logger.info("Scheduler stopped")
