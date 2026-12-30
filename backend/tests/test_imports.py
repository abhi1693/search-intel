from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from searchintel.main import app

HEADER = "\ufeffDate,Clicks,Impressions,CTR,Position\r\n"
EXPORT = HEADER + (
    "2026-03-08,10,100,10%,3.5\r\n"
    "2026-03-06,15,300,5%,8.5\r\n"
    "2026-03-05,0,0,0%,0\r\n"
    "2026-03-01,8,100,8%,10\r\n"
)


def project(client):
    response = client.post(
        "/api/projects",
        json={"name": "Example", "domain": f"{uuid4()}.example.org"},
    )
    return f"/api/projects/{response.json()['id']}"


def test_import_reconciles_dates_and_preserves_missing_observations():
    with TestClient(app) as client:
        path = project(client)
        other = project(client)
        upload = path + "/imports/search-console"
        for _ in range(2):
            result = client.post(upload, json={"csv": EXPORT})
            assert result.status_code == 200, result.text
            assert result.json() == {
                "days": 4,
                "start": "2026-03-01",
                "end": "2026-03-08",
            }
        report = client.get(path + "/search?days=7").json()
        assert report["current"] == {
            "clicks": 25,
            "impressions": 400,
            "ctr": 6.25,
            "position": 7.25,
            "days": 3,
        }
        assert report["previous"]["clicks"] == 8
        assert report["series"][-1]["date"] == "2026-03-08"
        assert report["series"][-2]["current"] is None
        assert report["series"][-4]["current"] == {
            "clicks": 0,
            "impressions": 0,
            "ctr": None,
            "position": None,
        }
        assert client.get(other + "/search").json()["current"] is None
        replacement = HEADER + '2026-03-08,40,"1,000",4%,4\n'
        assert client.post(upload, json={"csv": replacement}).is_success
        updated = client.get(path + "/search?days=7").json()
        assert updated["current"]["clicks"] == 55
        assert updated["current"]["impressions"] == 1300
        source = client.get(path + "/source").json()
        assert source["days"] == 4
        assert source["start"] == "2026-03-01"
        assert source["end"] == "2026-03-08"
        assert source["imported_at"]
        assert client.get(other + "/source").json()["days"] == 0


@pytest.mark.parametrize(
    "bad",
    [
        "2026-03-08,2,8,25%,5",
        "2026-03-02,-1,20,1%,8",
        "2026-02-29,2,20,10%,7",
        "2026-03-07,1,8,12.5%,nan",
        "2026-03-07,1,8,12.5%,inf",
        "2026-03-07,1,8,12.5%,0",
        "2026-03-07,1,8,12.5%",
        "2026-03-07,1,8,12.5%,3,unexpected",
        "2026-03-07,3,4.5,75%,3",
        "2026-03-07,1,100000000000000000000,0%,2",
        "2026-03-07,1,0,0%,0",
        '2026-03-07,"1,2",80,15%,3',
    ],
)
def test_invalid_export_never_partially_imports(bad):
    with TestClient(app) as client:
        path = project(client)
        result = client.post(
            path + "/imports/search-console", json={"csv": EXPORT + bad}
        )
        assert result.status_code == 400, result.text
        assert client.get(path + "/search").json()["current"] is None


def test_import_requires_an_existing_project():
    with TestClient(app) as client:
        url = f"/api/projects/{uuid4()}/imports/search-console"
        assert client.post(url, json={"csv": EXPORT}).status_code == 404


def test_imported_history_compares_equal_windows():
    from datetime import date, timedelta

    with TestClient(app) as client:
        path = project(client)
        start = date(2025, 1, 1)
        data = HEADER + "".join(
            f"{start + timedelta(days=i)},{i},200,{i / 2}%,5\n" for i in range(180)
        )
        result = client.post(path + "/imports/search-console", json={"csv": data})
        assert result.status_code == 200
        for days in (7, 28, 90):
            report = client.get(path + "/search", params={"days": days}).json()
            assert len(report["series"]) == days
            assert report["previous"]["days"] == days
            assert report["current"]["clicks"] == sum(range(180 - days, 180))
            assert report["previous"]["clicks"] == sum(
                range(180 - 2 * days, 180 - days)
            )
        assert client.get(path + "/search?days=8").status_code == 422


@pytest.mark.parametrize("data", [HEADER, "Date,Click\n2026-01-01,12", "Not CSV"])
def test_reject_missing_daily_data(data):
    with TestClient(app) as client:
        path = project(client)
        result = client.post(path + "/imports/search-console", json={"csv": data})
        assert result.status_code == 400
        assert result.json()["detail"]


@pytest.mark.parametrize("date", ["0001-01-01", "9999-12-31"])
def test_invalid_dates_cannot_displace_reporting_window(date):
    with TestClient(app) as client:
        path = project(client)
        result = client.post(
            path + "/imports/search-console",
            json={"csv": HEADER + date + ",5,100,5%,2"},
        )
        assert result.status_code == 400
        assert client.get(path + "/source").json()["days"] == 0


def test_unclosed_csv_quote_rejected():
    with TestClient(app) as client:
        path = project(client)
        result = client.post(
            path + "/imports/search-console", json={"csv": HEADER + '"2026-01-01,1,2'}
        )
        assert result.status_code == 400
        assert "Chart.csv" in result.json()["detail"]


def test_project_can_browse_older_windows():
    with TestClient(app) as client:
        path = project(client)
        assert client.post(
            path + "/imports/search-console", json={"csv": EXPORT}
        ).is_success
        previous = client.get(path + "/search?days=7&end=2026-03-01").json()
        assert previous["current"]["clicks"] == 8
        assert previous["series"][-1]["date"] == "2026-03-01"
        assert previous["earliest"] == "2026-03-01"
        assert previous["latest"] == "2026-03-08"
        gap = client.get(path + "/search?days=7&end=2026-02-20").json()
        assert gap["current"] is None
        assert gap["latest"] == "2026-03-08"
        assert client.get(path + "/search?end=0001-01-01").status_code == 422
