import os
from collections.abc import Iterator
from functools import cache
from typing import Annotated

import sqlalchemy as sa
from fastapi import Depends

metadata = sa.MetaData()
projects = sa.Table(
    "projects",
    metadata,
    sa.Column("id", sa.Uuid, primary_key=True, server_default=sa.text("uuidv7()")),
    sa.Column("name", sa.String(80), nullable=False),
    sa.Column("domain", sa.String(253), nullable=False),
    sa.UniqueConstraint("domain"),
)
daily = sa.Table(
    "daily_search",
    metadata,
    sa.Column("project_id", sa.ForeignKey("projects.id"), primary_key=True),
    sa.Column("date", sa.Date, primary_key=True),
    sa.Column("source", sa.String(40), nullable=False),
    sa.Column("clicks", sa.BigInteger, nullable=False),
    sa.Column("impressions", sa.BigInteger, nullable=False),
    sa.Column("position", sa.Float),
    sa.Column(
        "imported_at",
        sa.DateTime(timezone=True),
        nullable=False,
        server_default=sa.func.now(),
    ),
    sa.CheckConstraint("clicks >= 0 AND impressions >= 0"),
    sa.CheckConstraint("position IS NULL OR position >= 1"),
)


gsc = sa.Table(
    "gsc_connections",
    metadata,
    sa.Column("project_id", sa.ForeignKey("projects.id"), primary_key=True),
    sa.Column("property_url", sa.Text),
    sa.Column("credential", sa.LargeBinary),
    sa.Column("choices", sa.ARRAY(sa.Text)),
    sa.Column("status", sa.String(24), nullable=False),
    sa.Column("next_sync_at", sa.DateTime(timezone=True), index=True),
    sa.Column("last_synced_at", sa.DateTime(timezone=True)),
    sa.Column("last_error", sa.Text),
    sa.Column("failures", sa.Integer, nullable=False, server_default="0"),
    sa.Column("lease", sa.Uuid),
    sa.Column("selection_expires_at", sa.DateTime(timezone=True)),
)


@cache
def get_engine() -> sa.Engine:
    return sa.create_engine(os.environ["DATABASE_URL"], pool_pre_ping=True)


def connection() -> Iterator[sa.Connection]:
    with get_engine().begin() as db:
        yield db


Database = Annotated[sa.Connection, Depends(connection, scope="function")]
