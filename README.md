# SearchIntel

Explore one site's organic search performance at a time. Run the development stack with Docker Compose v2 and Watch support.

```sh
mkdir -p -m 700 .secrets
test -f .env || (umask 077 && printf 'POSTGRES_PASSWORD=%s\nSEARCHINTEL_UID=%s\n' "$(openssl rand -hex 24)" "$(id -u)" > .env)
docker compose up --build --watch
```

Open [SearchIntel](http://localhost:3001) and create your first project. SearchIntel starts with an empty database. Reports stay empty until you supply data for that project.

The [FastAPI reference](http://localhost:8000/docs) lists the JSON endpoints. Check the same API through Next.js with `curl -fsS http://localhost:3001/api/projects`.

## Connect Google Search Console

1. Create a project with the website domain. Open [Connectors](http://localhost:3001/sources) under **Configuration**.
2. Enable the [Google Search Console API](https://console.cloud.google.com/apis/library/searchconsole.googleapis.com)
   in your Google Cloud project. Configure the Google Auth Platform audience and consent screen.
   For an external app in Testing, add your Google account as a test user.
3. Create a [Web application OAuth client](https://console.cloud.google.com/auth/clients) and register
   `http://localhost:8000/api/gsc/callback` as an authorized redirect URI. Use the exact URI shown in the app
   if you changed the port. Download the client JSON after saving the URI.
4. Save the file as `.secrets/google-client.json` at the repository root. The backend reads this directory
   through a read-only mount. The page detects the file within a few seconds. Keep credentials out of Git.
5. Click **Connect Google Search Console** and grant read-only access with the account that can view your property.
   SearchIntel checks the domain against the properties returned by Google. If you have both a domain property
   and a matching HTTP or HTTPS root property, choose one within 15 minutes.

One client works across projects. Each project authorizes a single matching property. A reconnect keeps the same
property once it has synced, so its daily totals stay comparable. A URL prefix with another host or path won't match.
For long-running access, check your OAuth publishing status. Google [expires refresh tokens after seven days](https://developers.google.com/identity/protocols/oauth2#expiration)
for external apps in Testing that request Search Console access.

### Automatic updates

FastAPI queues the first sync immediately. It imports up to 180 days ending on the latest available
[finalized web search date](https://developers.google.com/webmaster-tools/v1/searchanalytics/query) in Pacific time.
The request allows up to 14 extra days for reporting delays so two 90-day periods can be compared.
The API may return fewer days. The next sync runs 24 hours after a successful run and overlaps the previous
14 days to pick up corrections. Keep the backend and database running. Closing the browser has no effect.
If the stack is offline, the worker catches up after restart, up to a 480-day request window.

**Connectors** shows the property, last successful sync, next run and coverage. Use **Sync now** to
refresh the full 180-day window on demand. Transient failures retry after five minutes with backoff up to six
hours. [Google quota limits](https://developers.google.com/webmaster-tools/limits) trigger an initial 15-minute
wait. If Google revokes access, reconnect to resume. **Disconnect** stops future syncs, forgets the local credential and keeps the history.
Manage Google's separate grant under [Google account connections](https://myaccount.google.com/connections).

The backend stores encrypted refresh tokens in PostgreSQL and a private encryption key in the separate
`token-key` volume. Preserve both volumes when moving an installation. Losing the key requires reconnecting.
Do not use `docker compose down --volumes` on a workspace you want to keep.

### Reports

Choose 7, 28 or 90 days in **Overview**. The latest period ends on the newest reported day. The dashed line
shows the preceding period of equal length when available. Select a metric to update the chart. Use the arrows
beside the dates to move through history. Open **Organic performance** for the full table.
**Clicks by weekday** totals the reported clicks for each weekday in the selected period.

CTR uses total clicks divided by total impressions. Average position is weighted by impressions.
Missing days appear as gaps. Comparisons require two complete periods. CTR changes use percentage points (pp),
and a lower position number means a better ranking.

### Optional historical CSV

Before connecting, you can import an unfiltered English Search Console performance export in **Connectors → Import historical CSV**.
Unzip the archive and choose **Chart.csv** for the selected project. The file has no website identifier.
Use a UTF-8 CSV up to 1 MB with Date, Clicks, Impressions and Position columns. The CTR column is optional.
An invalid row or duplicate date rejects the file. Imports replace matching dates within the project and retain
other dates. While connected, only the scheduled source can write observations.

## Local development

This is a single-user development app with no login. Only the web and API ports are published, both on loopback. Keep it local.
Both named volumes survive `docker compose down`. The backend applies Alembic migrations at startup.
Keep the password in the root `.env` with its database volume. Use a URL-safe value without special characters.
See [.env.example](.env.example) for the port settings.

Watch syncs `frontend/src` for Next.js Fast Refresh and `backend/searchintel` for Uvicorn reload. Migration edits restart the API. Dependency files and Dockerfiles trigger rebuilds. Restart Watch after editing Compose or `.env`.
To run in the background, use `docker compose up --build -d --wait` followed by `docker compose watch --no-up` in a terminal.

### API client

Install uv, Python 3.13 and Node.js 24 for host tooling. From the repository root, run the following commands.

```sh
(cd backend && uv sync --locked --no-build)
npm --prefix frontend ci --ignore-scripts
bash scripts/generate.sh
```

FastAPI exports the schema to `frontend/openapi.json`. Orval generates TanStack React Query hooks, query keys and types in `frontend/src/lib/generated.ts`.
Regenerate after changing a route or model. The frontend uses same-origin `/api` calls and Next.js forwards them to FastAPI.
App Router pages compose features under `frontend/src/features`. Shared atoms, molecules, organisms and templates live in `frontend/src/ui`.

### Checks

```sh
docker compose config --quiet
(cd backend && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy)
bash scripts/test-postgres.sh
npm --prefix frontend run format:check
npm --prefix frontend run typecheck
npm --prefix frontend run build
(cd frontend && npx playwright install chromium)
npm --prefix frontend test
```

The backend tests run migrations and pytest against a disposable PostgreSQL instance. The browser suite runs
a separate Compose project on temporary loopback ports with a temporary credentials directory. It exercises
the OAuth callback and background sync with Google traffic replaced at the HTTP boundary. The suite removes
its test volumes on exit. No real account or analytics data is required for tests.
