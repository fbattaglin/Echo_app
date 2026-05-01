# filepath: api/app.py
import asyncio
import os
from contextlib import asynccontextmanager
from pathlib import Path
from typing import AsyncGenerator

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from api import JOBS_ROOT, PROJECT_ROOT
from api.dependencies import get_io_executor, get_store, get_tts_executor
from api.routes.batch import router as batch_router
from api.routes.health import router as health_router
from api.routes.jobs import router as jobs_router
from api.routes.speakers import router as speakers_router
from api.routes.synthesize import router as synthesize_router
from api.routes.ws import router as ws_router

_FRONTEND_DIR = PROJECT_ROOT / "frontend"
_APP_HTML = _FRONTEND_DIR / "app.html"
_FAVICON = _FRONTEND_DIR / "public" / "echo_logo.png"


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncGenerator[None, None]:
    # Startup
    JOBS_ROOT.mkdir(parents=True, exist_ok=True)
    store = get_store()
    store.set_event_loop(asyncio.get_running_loop())
    store.start_cleanup_task()

    yield

    # Shutdown — drain the TTS thread gracefully, never interrupt mid-synthesis
    await store.stop_cleanup_task()
    get_tts_executor().shutdown(wait=True, cancel_futures=False)
    get_io_executor().shutdown(wait=True, cancel_futures=False)


def create_app() -> FastAPI:
    app = FastAPI(title="Echo TTS", lifespan=lifespan)

    # CORS — origins from env (comma-separated), sensible local defaults
    origins = os.environ.get(
        "CORS_ORIGINS", "http://localhost:5173,http://localhost:8501"
    ).split(",")
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in origins],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # API routes
    app.include_router(health_router, prefix="/api")
    app.include_router(speakers_router, prefix="/api")
    app.include_router(synthesize_router, prefix="/api")
    app.include_router(batch_router, prefix="/api")
    app.include_router(jobs_router, prefix="/api")

    # WebSocket routes — no prefix (Vite proxies /ws/... to backend)
    app.include_router(ws_router)

    # Static favicon
    if _FAVICON.exists():

        @app.get("/favicon.ico", include_in_schema=False)
        async def favicon() -> FileResponse:
            return FileResponse(str(_FAVICON))

    # Static fallback — serve frontend app.html at "/"
    if _APP_HTML.exists():

        @app.get("/", include_in_schema=False)
        async def root() -> FileResponse:
            return FileResponse(str(_APP_HTML))

    # Serve built frontend assets if dist/ exists
    _dist = _FRONTEND_DIR / "dist"
    if _dist.exists():
        app.mount("/", StaticFiles(directory=str(_dist), html=True), name="static")

    return app
