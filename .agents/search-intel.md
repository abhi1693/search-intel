# SearchIntel repository guidelines

## Start with the current checkout

Check the branch, status and relevant files before editing. Preserve unrelated work. Follow the user's scope
and workflow first. Keep verification notes local for uncommitted changes. Do not publish, deploy, open issues,
commit or push without authorization. Never include credentials, private exports, real analytics or sensitive
logs in version control, screenshots or fixtures.

## Structure and ownership

- Keep FastAPI routing and business logic in the owning domain under `backend/searchintel/`, Alembic revisions
  in `backend/migrations/versions/` and pytest tests in `backend/tests/`. Use typed Python 3.13, snake_case
  modules and functions, PascalCase classes, Ruff formatting and strict mypy.
- Keep Next.js App Router pages in `frontend/src/app/`, domain logic and API calls in `frontend/src/features/`,
  and shared TypeScript components in `frontend/src/ui/`. Use PascalCase components and kebab-case filenames.
  Atoms own basic controls. Molecules combine controls and labels. Organisms own larger interactions.
  Templates arrange navigation and content. Lower layers must not import higher layers or feature code.
  Check the installed Next.js docs under `frontend/node_modules/next/dist/docs/` for framework changes.
- Use the selected project throughout navigation and reporting. Filter data by project on the server.
  Keep provider parsing separate from normalized metrics. Preserve provenance and date ranges. Show missing
  observations as unknown and distinguish observations from estimates. Never populate development or live
  projects with invented data. Keep test fixtures in isolated test databases. New installations start empty.
  Prefer direct integrations and existing analytics. Do not introduce mandatory tracking scripts.
- Before cross-layer changes trace routes, data ownership, migration order, generated clients, callers and tests.
  Keep changes focused. Avoid speculative abstractions and compatibility paths for unshipped behavior.
  Update README instructions and verified examples with the change.

## Contracts and storage

Define request bodies, parameters, response models and error statuses in FastAPI and Pydantic. Regenerate
`frontend/openapi.json` and the Orval React Query hooks, keys and types with `bash scripts/generate.sh`. Do not duplicate DTOs, edit
generated code or hide contract mismatches with casts or any. Keep transport behavior in the shared request
function. Use Alembic for schema changes, test against disposable PostgreSQL and consider existing data
before any backfill or downgrade. Keep the development stack on loopback until authentication is in place.

## Development and verification

- Start locally with `docker compose up --build --watch`. Restart Watch after Compose or environment changes.
- Run `(cd backend && uv run --locked ruff check && uv run --locked ruff format --check && uv run --locked mypy)`.
- Run `bash scripts/test-postgres.sh` for backend behavior. Use `npm --prefix frontend run typecheck`,
  `npm --prefix frontend run build` and the Playwright journeys documented in README for UI work.
- Write a meaningful failing test before changing behavior, then implement and refactor. Use the Superpowers
  test-driven-development skill when available. Assert user-visible outcomes and real side effects. Never
  weaken assertions, skip valid failures or mock the behavior under test. Aim for at least 80% coverage
  on changed code. Exercise validation, empty, loading, error, recovery and isolation where relevant.
- Use isolated fixtures and real Next.js, FastAPI and PostgreSQL for integrated journeys. Replace external
  services with deterministic fixtures. Never call paid providers in tests. Inspect desktop and mobile
  layouts, keyboard navigation, focus, long content and narrow screens. Review a served production build
  for performance and accessibility. Record actual local, hosted and deployed results separately.
