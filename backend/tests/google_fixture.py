"""HTTP boundary shared by the isolated API and browser suites."""

import json
from urllib.parse import parse_qs

import httpx2

SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"


class Google:
    def __init__(self, host):
        self.sites = [
            {"siteUrl": "sc-domain:" + host, "permissionLevel": "siteOwner"},
            {
                "siteUrl": f"https://{host}.unrelated.org/",
                "permissionLevel": "siteOwner",
            },
        ]
        self.queries = []
        self.rows = [
            {
                "keys": ["2026-02-28"],
                "clicks": 3.0,
                "impressions": 100.0,
                "position": 4.6,
                "ctr": 0.03,
            }
        ]
        self.failure = None

    def __call__(self, req):
        assert req.url.scheme == "https"
        if req.url.host == "oauth2.googleapis.com":
            data = parse_qs(req.content.decode())
            assert data["client_secret"] == ["private-client"]
            if data["grant_type"] == ["authorization_code"]:
                assert data["code"] == ["one-use"]
                assert data["code_verifier"]
                return httpx2.Response(
                    200,
                    json={
                        "access_token": "access",
                        "refresh_token": "offline-secret",
                        "scope": SCOPE,
                    },
                )
            assert data["refresh_token"] == ["offline-secret"]
            if self.failure == "revoked":
                return httpx2.Response(400, json={"error": "invalid_grant"})
            return httpx2.Response(200, json={"access_token": "refreshed"})
        assert req.url.host == "www.googleapis.com"
        if req.method == "GET":
            assert req.url.path == "/webmasters/v3/sites"
            assert req.headers["authorization"] == "Bearer access"
            return httpx2.Response(200, json={"siteEntry": self.sites})
        assert req.headers["authorization"] == "Bearer refreshed"
        assert req.url.path.endswith("/searchAnalytics/query")
        self.queries.append(json.loads(req.content))
        if self.failure == "down":
            return httpx2.Response(503, text="private-provider-error")
        return httpx2.Response(200, json={"rows": self.rows} if self.rows else {})
