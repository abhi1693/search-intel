import asyncio
import os
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI
from sqlalchemy import select

from .database import Database, get_engine
from .gsc.routes import router as gsc_router
from .gsc.worker import work
from .imports import router as imports_router
from .projects import router as projects_router
from .search import router


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    stop = asyncio.Event()
    worker = (
        asyncio.create_task(work(stop)) if os.getenv("GSC_WORKER") == "true" else None
    )
    try:
        yield
    finally:
        stop.set()
        if worker:
            await worker
        get_engine().dispose()


app = FastAPI(title="SearchIntel", version="0.1.0", lifespan=lifespan)
app.include_router(projects_router)
app.include_router(imports_router)
app.include_router(gsc_router)
app.include_router(router)


@app.get("/health", operation_id="health")
def health(db: Database) -> dict[str, str]:
    db.execute(select(1))
    return {"status": "ok"}
