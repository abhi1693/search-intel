import json
import time
from datetime import UTC, date, datetime, timedelta
from urllib.parse import parse_qs, urlsplit
from uuid import uuid4
from zoneinfo import ZoneInfo

import httpx2
import pytest
import sqlalchemy as sa
from fastapi.testclient import TestClient
from google_fixture import SCOPE, Google

from searchintel.database import get_engine, gsc
from searchintel.gsc import google as provider
from searchintel.gsc.worker import claim, run_due
from searchintel.main import app

CALLBACK = "http://localhost:8000/api/gsc/callback"


@pytest.fixture
def client(monkeypatch, tmp_path):
    monkeypatch.setenv("GSC_CLIENT_FILE", str(tmp_path / "client.json"))
    monkeypatch.setenv("GSC_KEY_FILE", str(tmp_path / "token.key"))
    monkeypatch.delenv("GSC_WORKER", raising=False)
    with TestClient(app, base_url="http://localhost:8000") as session:
        yield session


def create(client):
    host = f"{uuid4()}.example.org"
    response = client.post("/api/projects", json={"name": "Docs", "domain": host})
    assert response.status_code == 201
    return f"/api/projects/{response.json()['id']}", host


def configure(tmp_path):
    (tmp_path / "client.json").write_text(
        json.dumps(
            {
                "web": {
                    "client_id": "client.apps.googleusercontent.com",
                    "client_secret": "private-client",
                    "redirect_uris": [CALLBACK],
                }
            }
        )
    )


def begin(client, path):
    result = client.get(path + "/gsc/authorize", follow_redirects=False)
    assert result.status_code == 303
    location = urlsplit(result.headers["location"])
    assert location.hostname == "accounts.google.com"
    params = parse_qs(location.query)
    assert params["access_type"] == ["offline"]
    assert params["redirect_uri"] == [CALLBACK]
    assert params["scope"] == [SCOPE]
    assert params["code_challenge_method"] == ["S256"]
    assert "private-client" not in result.headers["location"]
    assert "httponly" in result.headers["set-cookie"].lower()
    return params["state"][0]


def finish(client, state):
    result = client.get(
        "/api/gsc/callback",
        params={"state": state, "code": "one-use"},
        follow_redirects=False,
    )
    assert result.status_code == 303
    url = urlsplit(result.headers["location"])
    assert url.netloc == "localhost:3001"
    assert url.path == "/sources"
    assert "one-use" not in url.query
    return parse_qs(url.query)["gsc"][0]


def test_connection_needs_configuration_and_matches_project(client, tmp_path):
    path, _ = create(client)
    result = client.get(path + "/gsc")
    assert result.status_code == 200
    assert result.json()["configured"] is False
    assert result.json()["redirect_uri"] == CALLBACK
    assert (
        client.get(path + "/gsc/authorize", follow_redirects=False).status_code == 503
    )
    configure(tmp_path)
    assert client.get(path + "/gsc").json()["configured"] is True
    assert "private-client" not in client.get(path + "/gsc").text
    assert client.post(path + "/gsc/sync", json={}).status_code == 409
    assert client.get(f"/api/projects/{uuid4()}/gsc").status_code == 404


def test_callback_rejects_forged_or_missing_state(client, tmp_path):
    configure(tmp_path)
    path, _ = create(client)
    begin(client, path)
    assert finish(client, "invalid") == "invalid_state"
    assert client.get(path + "/gsc").json()["status"] == "disconnected"


def test_oauth_state_cookie_is_secure_on_https(client, tmp_path):
    configure(tmp_path)
    path, _ = create(client)
    result = client.get(
        "https://localhost:8000" + path + "/gsc/authorize", follow_redirects=False
    )
    assert result.status_code == 303
    attributes = result.headers["set-cookie"].lower().split("; ")[1:]
    assert {"secure", "httponly", "samesite=lax", "path=/api/gsc/callback"} <= set(
        attributes
    )


@pytest.fixture
def google(client, tmp_path, monkeypatch):
    configure(tmp_path)
    path, host = create(client)
    api = Google(host)
    monkeypatch.setattr(
        "searchintel.gsc.google.http_client",
        lambda: httpx2.Client(transport=httpx2.MockTransport(api)),
    )
    yield path, host, api
    client.delete(path + "/gsc")


def test_property_selection_cannot_cross_projects(client, google):
    path, host, api = google
    api.sites.append({"siteUrl": f"https://{host}/", "permissionLevel": "siteFullUser"})
    assert finish(client, begin(client, path)) == "select_property"
    status = client.get(path + "/gsc").json()
    assert set(status["properties"]) == {"sc-domain:" + host, f"https://{host}/"}
    assert (
        client.post(
            path + "/gsc/property", json={"site_url": "sc-domain:other.org"}
        ).status_code
        == 400
    )
    pick = client.post(path + "/gsc/property", json={"site_url": f"https://{host}/"})
    assert pick.status_code == 200
    assert pick.json()["status"] == "queued"
    other, _ = create(client)
    assert client.get(other + "/gsc").json()["status"] == "disconnected"


def test_no_matching_property_does_not_connect(client, google):
    path, host, api = google
    api.sites[0]["permissionLevel"] = "siteUnverifiedUser"
    assert finish(client, begin(client, path)) == "no_property"
    assert client.get(path + "/gsc").json()["status"] == "disconnected"


def test_http_prefix_is_a_property_identifier_only(client, google):
    path, host, api = google
    root = f"http://{host}/"
    api.sites = [
        {"siteUrl": value, "permissionLevel": "siteFullUser"}
        for value in (root, root + "news/", f"http://other.{host}/")
    ]
    assert finish(client, begin(client, path)) == "queued"
    assert client.get(path + "/gsc").json()["property_url"] == root
    assert run_due(datetime.now(UTC) + timedelta(seconds=2))
    assert len(api.queries) == 1


@pytest.fixture
def connected(client, google):
    path, host, api = google
    assert finish(client, begin(client, path)) == "queued"
    now = datetime.now(UTC) + timedelta(seconds=2)
    day = now.astimezone(ZoneInfo("America/Los_Angeles")).date() - timedelta(days=4)
    api.rows[0]["keys"] = [day.isoformat()]
    return path, api, now


def test_initial_history_then_daily_catchup_and_disconnect(client, connected):
    path, api, now = connected
    with get_engine().connect() as db:
        encrypted = db.scalar(
            sa.select(gsc.c.credential).where(gsc.c.project_id == path.split("/")[-1])
        )
        assert encrypted and b"offline-secret" not in encrypted
    assert run_due(now)
    assert not run_due(now + timedelta(hours=23))
    status = client.get(path + "/gsc")
    assert status.json()["status"] == "active"
    assert "offline-secret" not in status.text
    end = now.astimezone(ZoneInfo("America/Los_Angeles")).date() - timedelta(days=1)
    first = api.queries[0]
    # Include a publication lag buffer, then store 180 days ending on the latest row.
    assert first["startDate"] == (end - timedelta(days=193)).isoformat()
    assert first["endDate"] == end.isoformat()
    assert first["dataState"] == "final"
    assert first["dimensions"] == ["date"]
    assert client.get(path + "/search").json()["current"]["clicks"] == 3
    api.rows[0]["clicks"] = 7
    assert run_due(now + timedelta(days=1))
    assert api.queries[1]["startDate"] == (end - timedelta(days=13)).isoformat()
    assert client.get(path + "/source").json()["days"] == 1
    assert client.get(path + "/search").json()["current"]["clicks"] == 7
    assert (
        client.post(path + "/imports/search-console", json={"csv": "a"}).status_code
        == 409
    )
    assert client.post(path + "/gsc/sync").json()["status"] == "queued"
    assert run_due(now + timedelta(days=2))
    assert client.delete(path + "/gsc").json()["status"] == "disconnected"
    assert not run_due(now + timedelta(days=4))
    assert client.get(path + "/search").json()["current"]["clicks"] == 7


def test_failure_backoff_and_reauthorization(client, connected):
    path, api, now = connected
    api.failure = "down"
    assert run_due(now)
    result = client.get(path + "/gsc")
    assert result.json()["status"] == "retrying"
    assert "private-provider-error" not in result.text
    assert not run_due(now + timedelta(minutes=1))
    api.failure = None
    assert run_due(now + timedelta(minutes=6))
    assert client.get(path + "/gsc").json()["status"] == "active"
    api.failure = "revoked"
    assert run_due(now + timedelta(days=2))
    assert not run_due(now + timedelta(days=10))
    assert client.get(path + "/gsc").json()["status"] == "reauthorize"
    assert client.get(path + "/search").json()["current"]["clicks"] == 3


def test_empty_property_stays_empty_and_schedules_again(client, connected):
    path, api, now = connected
    api.rows = []
    assert run_due(now)
    assert client.get(path + "/source").json()["days"] == 0
    status = client.get(path + "/gsc").json()
    assert status["status"] == "active"
    assert status["next_sync_at"]


def test_disconnecting_discards_in_flight_results(client, connected, monkeypatch):
    path, api, now = connected
    request = provider.request

    def disconnect_before_response(*args, **kwargs):
        payload = request(*args, **kwargs)
        if "rows" in payload:
            assert not run_due(now)
            client.delete(path + "/gsc")
        return payload

    monkeypatch.setattr(provider, "request", disconnect_before_response)
    assert run_due(now)
    assert client.get(path + "/gsc").json()["status"] == "disconnected"
    assert client.get(path + "/source").json()["days"] == 0


def test_malformed_dates_do_not_replace_history(client, connected):
    path, api, now = connected
    api.rows.append(dict(api.rows[0], keys=["1999-01-01"]))
    assert run_due(now)
    assert client.get(path + "/source").json()["days"] == 0
    assert client.get(path + "/gsc").json()["last_error"] == "invalid_response"


def test_worker_starts_on_restart_and_recovers_abandoned_job(
    client, connected, monkeypatch
):
    path, api, now = connected
    claimed = claim(now)
    assert claimed is not None
    _, lease = claimed
    assert not run_due(now + timedelta(minutes=4))
    with get_engine().begin() as db:
        db.execute(
            sa.update(gsc)
            .where(gsc.c.lease == lease)
            .values(next_sync_at=now - timedelta(minutes=6))
        )
    monkeypatch.setenv("GSC_WORKER", "true")

    with TestClient(app) as restarted:
        deadline = time.monotonic() + 5
        while time.monotonic() < deadline:
            status = restarted.get(path + "/gsc").json()
            if status["status"] == "active":
                break
            time.sleep(0.05)
    assert status["status"] == "active"
    assert len(api.queries) == 1
    assert client.get(path + "/source").json()["days"] == 1


def test_expired_selection_forgets_the_credential(client, google):
    path, host, api = google
    api.sites.append({"siteUrl": f"https://{host}/", "permissionLevel": "siteOwner"})
    assert finish(client, begin(client, path)) == "select_property"
    assert not run_due(datetime.now(UTC) + timedelta(minutes=16))
    status = client.get(path + "/gsc").json()
    assert status["status"] == "disconnected"
    assert status["last_error"] == "selection_expired"
    assert not status["properties"]
    with get_engine().connect() as db:
        assert (
            db.scalar(
                sa.select(gsc.c.credential).where(
                    gsc.c.project_id == path.split("/")[-1]
                )
            )
            is None
        )


def test_catch_up_after_an_outage_includes_overlapping_dates(client, connected):
    path, api, now = connected
    assert run_due(now)
    assert run_due(now + timedelta(days=45))
    report = api.queries[-1]
    last = now.astimezone(ZoneInfo("America/Los_Angeles")).date()
    assert report["startDate"] == (last - timedelta(days=14)).isoformat()
    assert client.get(path + "/source").json()["days"] == 1
    assert client.get(path + "/gsc").json()["status"] == "active"


@pytest.mark.parametrize(
    "status_code,reason",
    [
        (403, "quotaExceeded"),
        (403, "rateLimitExceeded"),
        (429, "userRateLimitExceeded"),
    ],
)
def test_google_quota_pauses_without_demanding_consent(
    client, connected, monkeypatch, status_code, reason
):
    path, api, now = connected

    def quota(req):
        if req.url.host == "www.googleapis.com":
            return httpx2.Response(
                status_code,
                json={"error": {"errors": [{"reason": reason}], "message": "private"}},
            )
        return api(req)

    monkeypatch.setattr(
        provider,
        "http_client",
        lambda: httpx2.Client(transport=httpx2.MockTransport(quota)),
    )
    assert run_due(now)
    info = client.get(path + "/gsc").json()
    assert info["status"] == "retrying"
    assert info["last_error"] == "quota_exceeded"
    assert datetime.fromisoformat(info["next_sync_at"]) >= now + timedelta(minutes=15)
    assert not run_due(now + timedelta(minutes=14))


def test_google_connection_rejects_an_incomplete_grant(client, google, monkeypatch):
    path, host, api = google

    def no_refresh(request):
        return httpx2.Response(200, json={"access_token": "temporary", "scope": SCOPE})

    monkeypatch.setattr(
        provider,
        "http_client",
        lambda: httpx2.Client(transport=httpx2.MockTransport(no_refresh)),
    )
    assert finish(client, begin(client, path)) == "missing_refresh"
    assert client.get(path + "/gsc").json()["status"] == "disconnected"


def test_google_cancellation_does_not_clear_an_existing_connection(client, connected):
    path, api, now = connected
    assert run_due(now)
    result = client.get(
        "/api/gsc/callback",
        params={"state": begin(client, path), "error": "access_denied"},
        follow_redirects=False,
    )
    assert parse_qs(urlsplit(result.headers["location"]).query)["gsc"] == ["cancelled"]
    assert client.get(path + "/gsc").json()["status"] == "active"


def test_finalized_history_covers_two_quarters_even_with_a_reporting_delay(
    client, connected
):
    path, api, now = connected
    latest = date.fromisoformat(api.rows[0]["keys"][0])
    # The provider may return more than 180 dates and need not sort by date.
    api.rows = [
        dict(api.rows[0], keys=[(latest - timedelta(days=offset)).isoformat()])
        for offset in range(185)
    ]
    assert run_due(now)
    coverage = client.get(path + "/source").json()
    assert coverage["days"] == 180
    assert coverage["start"] == (latest - timedelta(days=179)).isoformat()
    assert coverage["end"] == latest.isoformat()
    report = client.get(path + "/search?days=90").json()
    assert report["current"]["days"] == report["previous"]["days"] == 90

    # On demand, re-check the initial history to pick up older revisions as well.
    api.rows[179]["clicks"] = 19
    assert client.post(path + "/gsc/sync").json()["status"] == "queued"
    assert run_due(now + timedelta(minutes=1))
    again = client.get(path + "/search?days=90").json()
    assert again["previous"]["clicks"] == report["previous"]["clicks"] + 16
    assert client.get(path + "/source").json()["days"] == 180
