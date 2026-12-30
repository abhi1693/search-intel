from uuid import uuid4

from fastapi.testclient import TestClient

from searchintel.main import app


def test_create_project_and_read_empty_report():
    with TestClient(app) as client:
        domain = f"{uuid4()}.example.org"
        body = {"name": "  First site  ", "domain": f"https://{domain.upper()}/"}
        response = client.post("/api/projects", json=body)
        assert response.status_code == 201
        project = response.json()
        assert project["name"] == "First site"
        assert project["domain"] == domain
        assert set(project) == {"id", "name", "domain"}
        assert project in client.get("/api/projects").json()
        report = client.get(f"/api/projects/{project['id']}/search").json()
        assert report["current"] is None
        assert report["series"] == []
        assert client.post("/api/projects", json=body).status_code == 409


def test_reject_invalid_websites():
    with TestClient(app) as client:
        for domain in ["", "localhost", "a b.com", "https://example.org/a", "x@y.com"]:
            result = client.post("/api/projects", json={"name": "X", "domain": domain})
            assert result.status_code == 422, domain
        assert client.get(f"/api/projects/{uuid4()}/search").status_code == 404


def test_restart_does_not_create_projects(monkeypatch):
    with TestClient(app) as client:
        existing = client.get("/api/projects").json()
    monkeypatch.setenv("SEED_DEMO", "true")
    with TestClient(app) as client:
        assert client.get("/api/projects").json() == existing
