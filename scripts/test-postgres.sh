#!/usr/bin/env bash
set -euo pipefail
unset GSC_WORKER API_PORT WEB_PORT
cd "$(dirname "$0")/../backend"
POSTGRES_PASSWORD=$(openssl rand -hex 24)
export POSTGRES_PASSWORD
db=$(docker run -d --rm -e POSTGRES_PASSWORD -p 127.0.0.1::5432 postgres:19-alpine)
trap 'docker rm -f "$db" >/dev/null' EXIT
port=$(docker port "$db" 5432/tcp | cut -d: -f2)
export DATABASE_URL="postgresql+psycopg://postgres:$POSTGRES_PASSWORD@127.0.0.1:$port/postgres"
for _ in {1..50}; do
  if docker exec "$db" pg_isready -h 127.0.0.1 -U postgres >/dev/null; then break; fi
  sleep .25
done
uv run --locked --no-build alembic upgrade head
uv run --locked --no-build alembic check
uv run --locked --no-build pytest --cov=searchintel --cov-report=term-missing --cov-fail-under=80 "$@"
