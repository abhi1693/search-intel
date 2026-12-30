FROM python:3.13-slim
COPY --from=ghcr.io/astral-sh/uv:0.14.0 /uv /usr/local/bin/uv
WORKDIR /app
ENV PATH="/app/.venv/bin:$PATH" PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1
COPY pyproject.toml uv.lock ./
RUN --mount=type=cache,target=/root/.cache/uv uv sync --locked --no-build --no-dev --no-install-project
ARG APP_UID=1000
RUN test "$APP_UID" -gt 0 && install -d -m 700 -o "$APP_UID" /var/lib/searchintel
COPY alembic.ini ./
COPY --chown=${APP_UID}:65534 migrations migrations
COPY --chown=${APP_UID}:65534 searchintel searchintel
USER ${APP_UID}:65534
CMD ["sh", "-ec", "alembic upgrade head && exec uvicorn searchintel.main:app --host 0.0.0.0 --no-access-log --reload --reload-dir searchintel"]
