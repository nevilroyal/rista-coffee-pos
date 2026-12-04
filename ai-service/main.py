from __future__ import annotations

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.routes import router as ai_router
from app.core.model_store import model_store
from app.core.settings import settings

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)


# ── Lifespan (replaces deprecated @app.on_event) ─────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Code before `yield`  →  runs once on startup.
    Code after  `yield`  →  runs once on shutdown.
    Models are loaded HERE, not inside route functions, so they are cached
    in memory for the entire life of the process — eliminating per-request
    load latency from the legacy Streamlit implementation.
    """
    logger.info("Loading ML models …")
    model_store.load()
    logger.info(
        "Startup complete. RF ready=%s | XGB ready=%s",
        model_store.rf_ready,
        model_store.xgb_ready,
    )
    yield
    # graceful shutdown hook (nothing to flush currently)
    logger.info("Shutting down rista-ai-service")


# ── Application ────────────────────────────────────────────────────────────

app = FastAPI(
    title=settings.ai_service_name,
    version="1.0.0",
    description="Sales forecasting microservice for Rista Coffee POS Pro.",
    lifespan=lifespan,
)

# ── CORS ─────────────────────────────────────────────────────────────────────

origins = [
    o.strip() for o in settings.cors_origins.split(",") if o.strip()
]

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["GET", "POST"],   # restrict to methods actually used
    allow_headers=["*"],
)

# ── Routes ─────────────────────────────────────────────────────────────────────

app.include_router(ai_router)
