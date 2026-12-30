from datetime import date, timedelta
from enum import IntEnum
from typing import Annotated
from uuid import UUID

import sqlalchemy as sa
from fastapi import APIRouter, Query
from pydantic import BaseModel

from .database import Database, daily
from .projects import Problem, require_project

router = APIRouter(prefix="/api/projects", tags=["Search"])


class SearchWindow(IntEnum):
    WEEK = 7
    MONTH = 28
    QUARTER = 90


class Metrics(BaseModel):
    clicks: int
    impressions: int
    ctr: float | None
    position: float | None


class Total(Metrics):
    days: int


class Point(BaseModel):
    date: date
    current: Metrics | None
    previous: Metrics | None


class Report(BaseModel):
    earliest: date | None
    latest: date | None
    current: Total | None
    previous: Total | None
    series: list[Point]


def summarize(values: list[Metrics]) -> Total | None:
    if not values:
        return None
    clicks = sum(v.clicks for v in values)
    impressions = sum(v.impressions for v in values)
    weighted = sum(v.impressions * v.position for v in values if v.position is not None)
    known = sum(v.impressions for v in values if v.position is not None)
    return Total(
        days=len(values),
        clicks=clicks,
        impressions=impressions,
        ctr=100 * clicks / impressions if impressions else None,
        position=weighted / known if known else None,
    )


@router.get(
    "/{project_id}/search",
    operation_id="searchReport",
    responses={404: {"model": Problem}},
)
def search(
    project_id: UUID,
    db: Database,
    days: SearchWindow = SearchWindow.MONTH,
    end: Annotated[date | None, Query(ge=date(1999, 1, 1))] = None,
) -> Report:
    require_project(db, project_id)
    earliest, latest = db.execute(
        sa.select(sa.func.min(daily.c.date), sa.func.max(daily.c.date)).where(
            daily.c.project_id == project_id
        )
    ).one()
    if latest is None:
        return Report(
            earliest=None, latest=None, current=None, previous=None, series=[]
        )
    end = min(end, latest) if end else latest
    start = end - timedelta(days=days - 1)
    period = timedelta(days=days)
    data = db.execute(
        sa.select(daily).where(
            daily.c.project_id == project_id, daily.c.date.between(start - period, end)
        )
    ).mappings()
    by_date = {
        r["date"]: Metrics(
            clicks=r["clicks"],
            impressions=r["impressions"],
            position=r["position"],
            ctr=100 * r["clicks"] / r["impressions"] if r["impressions"] else None,
        )
        for r in data
    }
    points = []
    for i in range(days):
        day = start + timedelta(days=i)
        points.append(
            Point(
                date=day, current=by_date.get(day), previous=by_date.get(day - period)
            )
        )
    return Report(
        earliest=earliest,
        latest=latest,
        current=summarize([p.current for p in points if p.current]),
        previous=summarize([p.previous for p in points if p.previous]),
        series=points,
    )
