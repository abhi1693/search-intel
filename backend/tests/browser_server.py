"""Compose test entrypoint. Only replace Google's outgoing HTTP transport."""

from datetime import datetime, timedelta
from zoneinfo import ZoneInfo

import httpx2
from google_fixture import Google

from searchintel.gsc import google
from searchintel.main import app as app

provider = Google("sync.example.org")
provider.sites.append(
    {"siteUrl": "https://sync.example.org/", "permissionLevel": "siteFullUser"}
)


def respond(request: httpx2.Request) -> httpx2.Response:
    # Simulate revocation after both the first import and a daily correction.
    if len(provider.queries) == 2:
        provider.failure = "revoked"
    if request.url.path.endswith("/searchAnalytics/query"):
        assert (
            "/sites/https%3A%2F%2Fsync.example.org%2F/" in request.url.raw_path.decode()
        )
        reported = datetime.now(ZoneInfo("America/Los_Angeles")).date() - timedelta(
            days=3
        )
        provider.rows[0]["keys"] = [reported.isoformat()]
        provider.rows[0]["clicks"] = 3 + len(provider.queries)
    return provider(request)


google.http_client = lambda: httpx2.Client(transport=httpx2.MockTransport(respond))
