"""Refresh due connections. PostgreSQL owns the schedule across restarts."""

import asyncio
import logging
from datetime import UTC, datetime, timedelta
from uuid import UUID, uuid4
from zoneinfo import ZoneInfo

import sqlalchemy as sa
from cryptography.fernet import InvalidToken

from ..database import get_engine, gsc
from ..observations import store_daily
from ..search_console import Observation
from . import google
from .config import ConfigurationError, cipher, client_settings

PACIFIC = ZoneInfo("America/Los_Angeles")
logger = logging.getLogger(__name__)


def claim(now: datetime) -> tuple[sa.RowMapping, UUID] | None:
    with get_engine().begin() as db:
        db.execute(
            sa.update(gsc)
            .where(gsc.c.selection_expires_at <= now)
            .values(
                status="disconnected",
                choices=None,
                credential=None,
                selection_expires_at=None,
                last_error="selection_expired",
            )
        )
        job = (
            db.execute(
                sa.select(gsc)
                .where(gsc.c.next_sync_at <= now)
                .order_by(gsc.c.next_sync_at)
                .limit(1)
                .with_for_update(skip_locked=True)
            )
            .mappings()
            .first()
        )
        if job is None:
            return None
        # Retain the original status to distinguish a full refresh from a daily run.
        # A crashed worker's job becomes eligible again after five minutes.
        lease = uuid4()
        db.execute(
            sa.update(gsc)
            .where(gsc.c.project_id == job["project_id"])
            .values(
                status="syncing", lease=lease, next_sync_at=now + timedelta(minutes=5)
            )
        )
        return job, lease


def fetch_history(access: str, job: sa.RowMapping, now: datetime) -> list[Observation]:
    end = now.astimezone(PACIFIC).date() - timedelta(days=1)
    # Allow two weeks of publication delay. The latest final date, not the wall
    # clock, anchors the two 90-day periods. Never fill in a missing date.
    history = timedelta(days=179)
    start = end - history - timedelta(days=14)
    if previous := job["last_synced_at"]:
        # Include missed runs plus 14 days of corrections after an outage.
        catch_up = max(
            end - timedelta(days=479),
            previous.astimezone(PACIFIC).date() - timedelta(days=14),
        )
        if job["status"] != "queued" or catch_up <= start:
            return google.query(access, job["property_url"], catch_up, end)
    rows = google.query(access, job["property_url"], start, end)
    first = max((row.date for row in rows), default=end) - history
    if previous:
        first = min(first, catch_up)
    return [row for row in rows if row.date >= first]


def run_due(now: datetime) -> bool:
    claimed = claim(now)
    if claimed is None:
        return False
    job, lease = claimed
    owner = sa.and_(gsc.c.project_id == job["project_id"], gsc.c.lease == lease)
    try:
        key = cipher()
        token = key.decrypt(job["credential"]).decode()
        access, refresh = google.tokens(
            client_settings(), grant_type="refresh_token", refresh_token=token
        )
        if refresh != token:
            with get_engine().begin() as db:
                db.execute(
                    sa.update(gsc)
                    .where(owner)
                    .values(credential=key.encrypt(refresh.encode()))
                )
        rows = fetch_history(access, job, now)
    except (InvalidToken, ConfigurationError, google.ProviderError) as exc:
        code = "key_unavailable" if isinstance(exc, InvalidToken) else str(exc)
        reconnect = code in {
            "authorization_expired",
            "permission_denied",
            "key_unavailable",
        }
        minutes = 15 if code == "quota_exceeded" else 5
        delay = min(360, minutes * 2 ** min(job["failures"], 7))
        with get_engine().begin() as db:
            db.execute(
                sa.update(gsc)
                .where(owner)
                .values(
                    status="reauthorize" if reconnect else "retrying",
                    next_sync_at=None if reconnect else now + timedelta(minutes=delay),
                    last_error=code,
                    failures=gsc.c.failures + 1,
                    lease=None,
                )
            )
        return True

    # A concurrent disconnect or reauthorization invalidates this lease. Commit
    # observations and the new schedule in one transaction, or neither.
    with get_engine().begin() as db:
        project = db.scalar(
            sa.update(gsc)
            .where(owner)
            .values(
                status="active",
                last_synced_at=now,
                next_sync_at=now + timedelta(days=1),
                failures=0,
                last_error=None,
                lease=None,
            )
            .returning(gsc.c.project_id)
        )
        if project:
            store_daily(db, project, "search_console_api", rows)
    return True


async def work(stop: asyncio.Event) -> None:
    while not stop.is_set():
        try:
            if await asyncio.to_thread(run_due, datetime.now(UTC)):
                continue
        except Exception as exc:
            # Never log SQL parameters, OAuth grants, or raw provider responses.
            logger.error("Search Console worker error (%s)", type(exc).__name__)
        try:
            await asyncio.wait_for(stop.wait(), timeout=5)
        except TimeoutError:
            pass
