#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
# Both localhost origins have to be known when configuring the OAuth redirect.
read -r WEB_PORT API_PORT < <(node --input-type=module <<'JS'
import { createServer } from "node:net";
import { once } from "node:events";
const ports = [createServer(), createServer()];
await Promise.all(ports.map(server => once(server.listen(0, "127.0.0.1"), "listening")));
console.log(...ports.map(server => server.address().port));
ports.forEach(server => server.close());
JS
)
export WEB_PORT API_PORT
POSTGRES_PASSWORD=$(openssl rand -hex 24)
export POSTGRES_PASSWORD
SEARCHINTEL_UID=$(id -u)
export SEARCHINTEL_UID
GSC_CREDENTIALS_DIR=$(mktemp -d)
export GSC_CREDENTIALS_DIR
export GSC_TEST_CLIENT="$GSC_CREDENTIALS_DIR/google-client.json"
export COMPOSE_PROJECT_NAME="search-intel-check-$$"
export COMPOSE_FILE=compose.yaml:scripts/compose.browser.yaml
cleanup_browser_stack() {
  docker compose down --volumes --rmi local
  if [[ -f "$GSC_TEST_CLIENT" ]]; then unlink "$GSC_TEST_CLIENT"; fi
  rmdir "$GSC_CREDENTIALS_DIR"
}
trap cleanup_browser_stack EXIT
docker compose up --build -d --wait
for service in backend frontend; do
  service_uid=$(docker compose exec -T "$service" id -u)
  if [[ ! "$service_uid" =~ ^[1-9][0-9]*$ ]]; then
    printf '%s must run as a non-root user\n' "$service" >&2
    exit 1
  fi
done
export BASE_URL="http://localhost:$WEB_PORT"
curl -fsS --retry 15 --retry-all-errors --retry-delay 1 "$BASE_URL/api/projects" >/dev/null
(cd frontend && node_modules/.bin/playwright test "$@")
