"""Normalize daily property totals from a Search Console performance export."""

import csv
import re
from collections.abc import Iterator
from datetime import UTC, date, datetime
from io import StringIO

from pydantic import BaseModel, Field


class Observation(BaseModel):
    date: date
    clicks: int = Field(ge=0, le=10**13)
    impressions: int = Field(ge=0, le=10**13)
    position: float | None = Field(ge=1, allow_inf_nan=False, le=10**6)


def count(value: str) -> int:
    if not re.fullmatch(r"[0-9]+|[0-9]{1,3}(?:,[0-9]{3})+", value):
        raise ValueError
    return int(value.replace(",", ""))


def parse_chart(text: str) -> Iterator[Observation]:
    reader = csv.DictReader(StringIO(text.removeprefix("\ufeff")), strict=True)
    required = {"Date", "Clicks", "Impressions", "Position"}
    fields = reader.fieldnames or []
    if not required.issubset(fields) or len(set(fields)) != len(fields):
        raise ValueError("Use Chart.csv with Date, Clicks, Impressions and Position.")
    seen: set[date] = set()
    for row in reader:
        try:
            if None in row or None in row.values():
                raise ValueError
            day = date.fromisoformat(row["Date"])
            if not date(2000, 1, 1) <= day <= datetime.now(UTC).date():
                raise ValueError
            if day.isoformat() != row["Date"] or day in seen:
                raise ValueError
            seen.add(day)
            clicks = count(row["Clicks"])
            impressions = count(row["Impressions"])
            if not impressions and clicks:
                raise ValueError
            # CTR is derived from the counts. Rounded daily percentages lose precision.
            yield Observation(
                date=day,
                clicks=clicks,
                impressions=impressions,
                position=float(row["Position"]) if impressions else None,
            )
        except ValueError as exc:
            raise ValueError(
                f"Check row {reader.line_num} for invalid values or a repeated date."
            ) from exc
    if not seen:
        raise ValueError("Chart.csv has no daily observations.")
