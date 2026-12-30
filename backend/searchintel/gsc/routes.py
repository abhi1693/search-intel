import secrets
from datetime import UTC, datetime, timedelta
from typing import Any, Literal
from urllib.parse import urlencode
from uuid import UUID

import sqlalchemy as sa
from cryptography.fernet import InvalidToken
from fastapi import APIRouter, HTTPException, Request
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, ValidationError
from sqlalchemy.dialects.postgresql import insert

from ..database import Database, gsc
from ..projects import Problem, require_project
from . import google
from .config import (
    ConfigurationError,
    api_origin,
    cipher,
    client_settings,
    redirect_uri,
    web_origin,
)

router = APIRouter(prefix="/api", tags=["Google Search Console"])
PATH = "/projects/{project_id}/gsc"
COOKIE = "searchintel_oauth"
CALLBACK = "/gsc/callback"
NOT_FOUND: dict[int | str, dict[str, Any]] = {404: {"model": Problem}}


class Connection(BaseModel):
    configured: bool
    setup_error: str | None
    redirect_uri: str
    authorize_url: str
    status: Literal[
        "disconnected",
        "select_property",
        "queued",
        "syncing",
        "active",
        "retrying",
        "reauthorize",
    ]
    property_url: str | None
    properties: list[str]
    last_synced_at: datetime | None
    next_sync_at: datetime | None
    last_error: str | None


class Selection(BaseModel):
    site_url: str


class Flow(BaseModel):
    state: str
    verifier: str
    project_id: UUID


def status(db: Database, project_id: UUID) -> Connection:
    setup_error = None
    try:
        client_settings()
        cipher()
    except ConfigurationError as exc:
        setup_error = str(exc)
    row = (
        db.execute(sa.select(gsc).where(gsc.c.project_id == project_id))
        .mappings()
        .first()
    )
    return Connection(
        configured=setup_error is None,
        setup_error=setup_error,
        redirect_uri=redirect_uri(),
        authorize_url=api_origin() + f"/api/projects/{project_id}/gsc/authorize",
        status=row["status"] if row else "disconnected",
        property_url=row["property_url"] if row else None,
        properties=row["choices"] or [] if row else [],
        last_synced_at=row["last_synced_at"] if row else None,
        next_sync_at=row["next_sync_at"] if row and not row["lease"] else None,
        last_error=row["last_error"] if row else None,
    )


@router.get(PATH, operation_id="searchConsole", responses=NOT_FOUND)
def get_connection(project_id: UUID, db: Database) -> Connection:
    require_project(db, project_id)
    return status(db, project_id)


@router.get(
    PATH + "/authorize",
    status_code=303,
    response_class=RedirectResponse,
    responses={**NOT_FOUND, 503: {"model": Problem}},
    operation_id="authorizeGoogle",
)
def authorize(project_id: UUID, db: Database, request: Request) -> RedirectResponse:
    require_project(db, project_id)
    try:
        settings = client_settings()
        key = cipher()
    except ConfigurationError as exc:
        raise HTTPException(503, "Complete Google OAuth setup first.") from exc
    flow = Flow(
        state=secrets.token_urlsafe(32),
        verifier=secrets.token_urlsafe(56),
        project_id=project_id,
    )
    response = RedirectResponse(
        google.authorization_url(settings, flow.state, flow.verifier),
        status_code=303,
        headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )
    response.set_cookie(
        COOKIE,
        key.encrypt(flow.model_dump_json().encode()).decode(),
        max_age=600,
        secure=request.url.scheme == "https" or request.url.hostname != "localhost",
        httponly=True,
        samesite="lax",
        path="/api" + CALLBACK,
    )
    return response


def returning(result: str, project_id: UUID | None = None) -> RedirectResponse:
    params = {"gsc": result}
    if project_id:
        params["project"] = str(project_id)
    response = RedirectResponse(
        web_origin() + "/sources?" + urlencode(params),
        status_code=303,
        headers={"Cache-Control": "no-store", "Referrer-Policy": "no-referrer"},
    )
    response.delete_cookie(COOKIE, path="/api" + CALLBACK)
    return response


@router.get(
    CALLBACK,
    operation_id="googleCallback",
    status_code=303,
    response_class=RedirectResponse,
    responses=NOT_FOUND,
)
def callback(
    request: Request, db: Database, state: str = "", code: str = "", error: str = ""
) -> RedirectResponse:
    try:
        key = cipher()
        flow = Flow.model_validate_json(
            key.decrypt(request.cookies.get(COOKIE, "").encode(), ttl=600)
        )
    except (InvalidToken, ValidationError, ConfigurationError):
        return returning("invalid_state")
    if not secrets.compare_digest(flow.state.encode(), state.encode()):
        return returning("invalid_state")
    project_id = flow.project_id
    if error or not code:
        return returning("cancelled", project_id)

    project = require_project(db, project_id)
    try:
        refresh, choices = google.authorize(
            client_settings(), code, flow.verifier, project.domain
        )
    except (google.ProviderError, ConfigurationError) as exc:
        return returning(str(exc), project_id)

    # Reauthorization must keep the same property for existing historical data.
    existing = db.scalar(
        sa.select(gsc.c.property_url)
        .where(gsc.c.project_id == project_id)
        .with_for_update()
    )
    if existing and existing not in choices:
        return returning("no_property", project_id)
    selected = existing or (choices[0] if len(choices) == 1 else None)
    now = datetime.now(UTC)
    result = "queued" if selected else "select_property"
    values = dict(
        status=result,
        property_url=selected,
        credential=key.encrypt(refresh.encode()),
        choices=None if selected else choices,
        selection_expires_at=None if selected else now + timedelta(minutes=15),
        next_sync_at=now if selected else None,
        failures=0,
        last_error=None,
        lease=None,
    )
    db.execute(
        insert(gsc)
        .values(project_id=project_id, **values)
        .on_conflict_do_update(index_elements=[gsc.c.project_id], set_=values)
    )
    return returning(result, project_id)


@router.post(
    PATH + "/property",
    operation_id="selectSearchProperty",
    responses={**NOT_FOUND, 400: {"model": Problem}},
)
def select_property(project_id: UUID, body: Selection, db: Database) -> Connection:
    require_project(db, project_id)
    now = datetime.now(UTC)
    selected = db.scalar(
        sa.update(gsc)
        .where(
            gsc.c.project_id == project_id,
            gsc.c.status == "select_property",
            gsc.c.selection_expires_at > now,
            sa.any_(gsc.c.choices) == body.site_url,
        )
        .values(
            property_url=body.site_url,
            choices=None,
            status="queued",
            next_sync_at=now,
            selection_expires_at=None,
        )
        .returning(gsc.c.project_id)
    )
    if not selected:
        raise HTTPException(400, "Choose an authorized property or reconnect Google.")
    return status(db, project_id)


@router.post(
    PATH + "/sync",
    operation_id="syncSearchConsole",
    responses={**NOT_FOUND, 409: {"model": Problem}},
)
def sync_now(project_id: UUID, db: Database) -> Connection:
    require_project(db, project_id)
    queued = db.scalar(
        sa.update(gsc)
        .where(gsc.c.project_id == project_id, gsc.c.status.in_(("active", "retrying")))
        .values(status="queued", next_sync_at=datetime.now(UTC), last_error=None)
        .returning(gsc.c.project_id)
    )
    result = status(db, project_id)
    if not queued and result.status not in ("queued", "syncing"):
        raise HTTPException(409, "Connect Google and select a property first.")
    return result


@router.delete(PATH, operation_id="disconnectSearchConsole", responses=NOT_FOUND)
def disconnect(project_id: UUID, db: Database) -> Connection:
    require_project(db, project_id)
    db.execute(
        sa.update(gsc)
        .where(gsc.c.project_id == project_id)
        .values(
            credential=None,
            lease=None,
            choices=None,
            status="disconnected",
            last_error=None,
            next_sync_at=None,
            selection_expires_at=None,
            failures=0,
            property_url=sa.case(
                (gsc.c.last_synced_at.is_not(None), gsc.c.property_url)
            ),
        )
    )
    return status(db, project_id)
