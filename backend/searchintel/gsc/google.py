"""The only network boundary for Google OAuth and Search Console."""

import base64
import hashlib
from datetime import date
from typing import Any
from urllib.parse import quote, urlencode, urlunsplit

import httpx2
from pydantic import BaseModel, ValidationError

from ..search_console import Observation
from .config import Client, redirect_uri

SCOPE = "https://www.googleapis.com/auth/webmasters.readonly"
SITES = "https://www.googleapis.com/webmasters/v3/sites"
QUOTA_ERRORS = {
    "quotaExceeded",
    "dailyLimitExceeded",
    "rateLimitExceeded",
    "userRateLimitExceeded",
    "servingLimitExceeded",
}


class ProviderError(Exception):
    """A stable error code. Never expose token responses or provider exceptions."""


def http_client() -> httpx2.Client:
    return httpx2.Client(timeout=25, follow_redirects=False)


def authorization_url(client: Client, state: str, verifier: str) -> str:
    challenge = base64.urlsafe_b64encode(hashlib.sha256(verifier.encode()).digest())
    return "https://accounts.google.com/o/oauth2/v2/auth?" + urlencode(
        {
            "client_id": client.client_id,
            "redirect_uri": redirect_uri(),
            "scope": SCOPE,
            "response_type": "code",
            "prompt": "consent",
            "access_type": "offline",
            "state": state,
            "code_challenge_method": "S256",
            "code_challenge": challenge.rstrip(b"=").decode(),
        }
    )


def request(method: str, url: str, **kwargs: Any) -> dict[str, Any]:
    try:
        with http_client() as http:
            result = http.request(method, url, **kwargs)
    except httpx2.HTTPError as exc:
        raise ProviderError("unavailable") from exc
    if result.status_code == 429:
        raise ProviderError("quota_exceeded")
    if result.status_code >= 500:
        raise ProviderError("unavailable")
    if result.status_code == 401:
        raise ProviderError("authorization_expired")
    try:
        payload = result.json()
    except ValueError as exc:
        raise ProviderError("invalid_response") from exc
    if not isinstance(payload, dict):
        raise ProviderError("invalid_response")
    if result.status_code == 403:
        # Google also uses 403 for temporary quota limits. Keep the grant.
        detail = payload.get("error")
        reasons = detail.get("errors") if isinstance(detail, dict) else None
        if isinstance(reasons, list) and any(
            isinstance(entry, dict) and str(entry.get("reason")) in QUOTA_ERRORS
            for entry in reasons
        ):
            raise ProviderError("quota_exceeded")
        raise ProviderError("permission_denied")
    if not result.is_success:
        if payload.get("error") == "invalid_grant":
            raise ProviderError("authorization_expired")
        if payload.get("error") == "invalid_client":
            raise ProviderError("invalid_client")
        raise ProviderError("request_failed")
    return payload


def tokens(client: Client, **grant: str) -> tuple[str, str]:
    response = request(
        "POST",
        "https://oauth2.googleapis.com/token",
        data={
            "client_id": client.client_id,
            "client_secret": client.client_secret.get_secret_value(),
            **grant,
        },
    )
    access = response.get("access_token")
    refresh = response.get("refresh_token") or grant.get("refresh_token")
    if not isinstance(access, str) or not access:
        raise ProviderError("invalid_response")
    if not isinstance(refresh, str) or not refresh:
        raise ProviderError("missing_refresh")
    if "scope" in response and SCOPE not in str(response["scope"]).split():
        raise ProviderError("permission_denied")
    return access, refresh


class Site(BaseModel):
    siteUrl: str
    permissionLevel: str


class Properties(BaseModel):
    siteEntry: list[Site] = []


def authorize(
    client: Client, code: str, verifier: str, domain: str
) -> tuple[str, list[str]]:
    access, refresh = tokens(
        client,
        grant_type="authorization_code",
        code=code,
        code_verifier=verifier,
        redirect_uri=redirect_uri(),
    )
    response = request("GET", SITES, headers={"Authorization": "Bearer " + access})
    try:
        sites = Properties.model_validate(response).siteEntry
    except ValidationError as exc:
        raise ProviderError("invalid_response") from exc
    # URL-prefix properties are identifiers. Only the Google API is contacted.
    expected = {
        urlunsplit((scheme, domain, "/", "", "")) for scheme in ("https", "http")
    }
    expected.add(f"sc-domain:{domain}")
    choices = sorted(
        {
            site.siteUrl
            for site in sites
            if site.permissionLevel
            in {"siteOwner", "siteFullUser", "siteRestrictedUser"}
            and site.siteUrl in expected
        }
    )
    if not choices:
        raise ProviderError("no_property")
    return refresh, choices


class DailyRow(BaseModel):
    keys: tuple[date]
    clicks: int
    impressions: int
    position: float | None = None


class QueryResult(BaseModel):
    rows: list[DailyRow] = []


def query(token: str, site: str, start: date, end: date) -> list[Observation]:
    result = request(
        "POST",
        f"{SITES}/{quote(site, safe='')}/searchAnalytics/query",
        headers={"Authorization": "Bearer " + token},
        json={
            "startDate": start.isoformat(),
            "endDate": end.isoformat(),
            "type": "web",
            "dimensions": ["date"],
            "dataState": "final",
            # One row per date, even during a catch-up after extended downtime.
            "rowLimit": 1000,
        },
    )
    rows: list[Observation] = []
    seen: set[date] = set()
    try:
        for row in QueryResult.model_validate(result).rows:
            day = row.keys[0]
            if day in seen or not start <= day <= end:
                raise ValueError
            if (row.clicks and not row.impressions) or (
                row.impressions and row.position is None
            ):
                raise ValueError
            seen.add(day)
            rows.append(
                Observation(
                    date=day,
                    clicks=row.clicks,
                    impressions=row.impressions,
                    position=row.position if row.impressions else None,
                )
            )
    except ValueError as exc:
        raise ProviderError("invalid_response") from exc
    return rows
