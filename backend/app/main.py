import logging
import time

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import OperationalError

from .database import Base, engine, SessionLocal
from . import models  # noqa: F401  (ensures models are registered)
from .seed import seed_database
from .routes import component_types, instance_types, quotes, calculator

logger = logging.getLogger("uvicorn.error")

app = FastAPI(
    title="EKS Sizing Calculator API",
    description=(
        "Calculate Kubernetes/EKS resource needs for grouped microservice "
        "workloads and estimate the required EC2 nodes."
    ),
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _wait_for_db(max_attempts: int = 30, delay_seconds: float = 2.0) -> None:
    for attempt in range(1, max_attempts + 1):
        try:
            with engine.connect() as conn:
                conn.execute(text("SELECT 1"))
            logger.info("Database connection successful.")
            return
        except OperationalError as exc:
            logger.warning(
                "Database not ready (attempt %d/%d): %s",
                attempt, max_attempts, exc,
            )
            time.sleep(delay_seconds)
    raise RuntimeError("Could not connect to the database after retries.")


@app.on_event("startup")
def on_startup() -> None:
    _wait_for_db()
    Base.metadata.create_all(bind=engine)
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()


@app.get("/api/health", tags=["health"])
def health() -> dict:
    return {"status": "ok"}


app.include_router(component_types.router)
app.include_router(instance_types.router)
app.include_router(quotes.router)
app.include_router(calculator.router)
