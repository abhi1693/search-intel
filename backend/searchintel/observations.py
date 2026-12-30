"""Store normalized property totals, including corrections for existing dates."""

from typing import Literal
from uuid import UUID

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import insert

from .database import daily
from .search_console import Observation


def store_daily(
    db: sa.Connection,
    project_id: UUID,
    source: Literal["search_console_csv", "search_console_api"],
    rows: list[Observation],
) -> None:
    if not rows:
        return
    stmt = insert(daily)
    upsert = stmt.on_conflict_do_update(
        index_elements=[daily.c.project_id, daily.c.date],
        set_={
            **{
                key: stmt.excluded[key]
                for key in ("clicks", "impressions", "position", "source")
            },
            "imported_at": sa.func.now(),
        },
    )
    db.execute(
        upsert,
        [dict(project_id=project_id, source=source, **r.model_dump()) for r in rows],
    )
