"""PaperWeave API.

    uvicorn app.main:app --reload        (from backend/)
"""

import logging
import time
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app import config, stores
from app.agent import llm
from app.api import chat, papers

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("paperweave")


@asynccontextmanager
async def lifespan(_: FastAPI):
    logging.getLogger("paperweave").info("LLM providers: %s", ", ".join(llm.provider_names()))
    yield
    stores.close()


app = FastAPI(title="PaperWeave API", version="0.1.0", lifespan=lifespan)
app.add_middleware(
    CORSMiddleware,
    allow_origins=config.CORS_ORIGINS,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)
app.include_router(chat.router)
app.include_router(papers.router)


HEALTH_RETRY_S = 2


def _retry_once(check, name: str):
    """A free-tier database can drop one request (Qdrant Cloud did, Dec 2026), and one 503 makes
    Render report a server failure; so retry once after a short pause before giving up."""
    try:
        return check()
    except Exception as exc:  # noqa: BLE001
        log.info("health: %s check failed once, retrying: %r", name, exc)
        time.sleep(HEALTH_RETRY_S)
        return check()


def check_databases() -> dict:
    """Real reads on both databases. UptimeRobot calls /health every few minutes, which keeps
    Render awake and stops AuraDB (3 idle days) and Qdrant Cloud (1 idle week) from pausing."""
    status = {}
    try:
        status["papers"] = _retry_once(lambda: stores.read("MATCH (p:Paper) RETURN count(p) AS n")[0]["n"], "Neo4j")
    except Exception as exc:  # noqa: BLE001
        status["neo4j_error"] = type(exc).__name__
        log.warning("health: Neo4j check failed: %r", exc)  # the reason shows in Render's logs
    try:
        points, _ = _retry_once(
            lambda: stores.qdrant().scroll(config.QDRANT_COLLECTION, limit=1, with_payload=False), "Qdrant"
        )
        status["vectors_ok"] = bool(points)
    except Exception as exc:  # noqa: BLE001
        status["qdrant_error"] = type(exc).__name__
        log.warning("health: Qdrant check failed: %r", exc)
    return status


@app.api_route("/health", methods=["GET", "HEAD"])
def health():
    status = check_databases()
    ok = "papers" in status and status.get("vectors_ok") is True
    # The models in use change on their own when providers retire one, so show them here.
    return JSONResponse({"status": "ok" if ok else "degraded", **status, "models": llm.provider_names()},
                        status_code=200 if ok else 503)


@app.get("/")
def root():
    return {"name": "PaperWeave API", "docs": "/docs", "health": "/health"}
