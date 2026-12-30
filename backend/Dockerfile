FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /usr/local/bin/uv
WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --locked --no-dev --no-install-project
COPY alembic.ini ./
COPY migrations migrations
COPY searchintel searchintel
CMD ["sh", "-ec", "alembic upgrade head && exec uvicorn searchintel.main:app --host 0.0.0.0 --no-access-log --reload --reload-dir searchintel"]
