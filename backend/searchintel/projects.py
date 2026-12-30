import re
from uuid import UUID

import sqlalchemy as sa
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, ConfigDict, Field, field_validator
from sqlalchemy.dialects.postgresql import insert

from .database import Database, projects

router = APIRouter(prefix="/api/projects", tags=["Projects"])


class Problem(BaseModel):
    detail: str


class NewProject(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    name: str = Field(min_length=1, max_length=80)
    domain: str = Field(max_length=265)

    @field_validator("domain")
    @classmethod
    def normalize(cls, value: str) -> str:
        host = re.sub(r"^https?://", "", value.lower()).removesuffix("/")
        label = r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?"
        if len(host) > 253 or not re.fullmatch(rf"(?:{label}\.)+[a-z]{{2,63}}", host):
            raise ValueError("Enter a domain without a path or port.")
        return host


class Project(NewProject):
    model_config = ConfigDict(extra="ignore")
    id: UUID


@router.get("", operation_id="listProjects")
def list_projects(db: Database) -> list[Project]:
    rows = db.execute(sa.select(projects).order_by(projects.c.name, projects.c.id))
    return [Project.model_validate(row) for row in rows.mappings()]


@router.post(
    "",
    operation_id="createProject",
    status_code=201,
    responses={409: {"model": Problem}},
)
def create_project(body: NewProject, db: Database) -> Project:
    row = (
        db.execute(
            insert(projects)
            .values(**body.model_dump())
            .on_conflict_do_nothing()
            .returning(projects)
        )
        .mappings()
        .first()
    )
    if row is None:
        raise HTTPException(409, "That domain already has a project.")
    return Project.model_validate(row)


def require_project(db: Database, project_id: UUID) -> Project:
    row = (
        db.execute(sa.select(projects).where(projects.c.id == project_id))
        .mappings()
        .first()
    )
    if row is None:
        raise HTTPException(404, "Project not found.")
    return Project.model_validate(row)
