#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
(cd backend && uv run --locked python export_openapi.py)
npm --prefix frontend run generate
