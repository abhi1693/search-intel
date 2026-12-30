import csv
from datetime import date, datetime
from uuid import UUID

import sqlalchemy as sa
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from .database import Database, daily, gsc
from .observations import store_daily
from .projects import Problem, require_project
from .search_console import parse_chart

router = APIRouter(prefix="/api/projects", tags=["Sources"])


class ChartExport(BaseModel):
    csv: str = Field(min_length=1, max_length=1_000_000)


class Imported(BaseModel):
    days: int
    start: date
    end: date


class Coverage(BaseModel):
    days: int
    start: date | None
    end: date | None
    imported_at: datetime | None


@router.get(
    "/{project_id}/source",
    operation_id="sourceCoverage",
    responses={404: {"model": Problem}},
)
def coverage(project_id: UUID, db: Database) -> Coverage:
    require_project(db, project_id)
    summary = (
        db.execute(
            sa.select(
                sa.func.count().label("days"),
                sa.func.min(daily.c.date).label("start"),
                sa.func.max(daily.c.date).label("end"),
                sa.func.max(daily.c.imported_at).label("imported_at"),
            ).where(daily.c.project_id == project_id)
        )
        .mappings()
        .one()
    )
    return Coverage.model_validate(summary)


@router.post(
    "/{project_id}/imports/search-console",
    operation_id="importSearchConsole",
    responses={code: {"model": Problem} for code in (400, 404, 409)},
)
def import_search_console(
    project_id: UUID, body: ChartExport, db: Database
) -> Imported:
    require_project(db, project_id)
    active = db.scalar(
        sa.select(gsc.c.status).where(gsc.c.project_id == project_id).with_for_update()
    )
    if active and active != "disconnected":
        raise HTTPException(409, "Disconnect Google before importing a CSV.")
    try:
        rows = sorted(parse_chart(body.csv), key=lambda r: r.date)
    except csv.Error as exc:
        raise HTTPException(
            400, "Could not read Chart.csv. Check CSV quoting."
        ) from exc
    except ValueError as exc:
        raise HTTPException(400, str(exc)) from exc

    store_daily(db, project_id, "search_console_csv", rows)
    return Imported(days=len(rows), start=rows[0].date, end=rows[-1].date)
