import logging
from functools import lru_cache

from fastapi import HTTPException
from sqlalchemy import create_engine, inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.orm import DeclarativeBase, Session, sessionmaker

from ..config import settings

logger = logging.getLogger("briefready.db")


class Base(DeclarativeBase):
    """SQLAlchemy declarative base for all BriefReady ORM models."""


@lru_cache(maxsize=1)
def get_engine() -> Engine:
    url = settings.resolved_database_url
    if url.startswith("sqlite"):
        return create_engine(url, connect_args={"check_same_thread": False}, pool_pre_ping=True)
    # Supabase transaction pooler (port 6543) does not support prepared statements, and serverless
    # functions should hold only a few connections each.
    return create_engine(
        url,
        pool_pre_ping=True,
        pool_size=5,
        max_overflow=2,
        pool_recycle=300,
        connect_args={"prepare_threshold": None, "connect_timeout": 10},
    )


@lru_cache(maxsize=1)
def get_sessionmaker() -> sessionmaker:
    return sessionmaker(bind=get_engine(), autoflush=False, autocommit=False, expire_on_commit=False)


def init_db() -> None:
    """Create missing tables and add any missing columns without destroying existing records."""
    from ..models import entities  # noqa: F401

    engine = get_engine()
    Base.metadata.create_all(bind=engine)

    inspector = inspect(engine)
    tables = set(inspector.get_table_names())
    if "projects" in tables:
        cols = {c["name"] for c in inspector.get_columns("projects")}
        if "owner_hash" not in cols:
            # Legacy rows keep NULL and are therefore visible to no one: they are never exposed by default.
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE projects ADD COLUMN owner_hash VARCHAR(64)"))
        with engine.begin() as conn:
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_projects_owner_hash ON projects (owner_hash)"))
    if "project_inputs" in tables:
        cols = {c["name"] for c in inspector.get_columns("project_inputs")}
        if "storage_path" not in cols:
            with engine.begin() as conn:
                conn.execute(text("ALTER TABLE project_inputs ADD COLUMN storage_path VARCHAR(500)"))
    if "conversation_messages" in tables:
        with engine.begin() as conn:
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_conv_project_created ON conversation_messages (project_id, created_at)"))
            conn.execute(text("CREATE INDEX IF NOT EXISTS ix_conv_id_created ON conversation_messages (conversation_id, created_at)"))


def check_db_health() -> dict:
    """Verify live database connectivity without exposing credentials."""
    backend = settings.database_backend_label()
    try:
        with get_engine().connect() as conn:
            conn.execute(text("SELECT 1"))
            proj_count = conn.execute(text("SELECT COUNT(*) FROM projects")).scalar() or 0
        return {"connected": True, "database_backend": backend, "projects_count": int(proj_count)}
    except Exception as exc:
        logger.error("Database health check failed: %s", type(exc).__name__)
        return {"connected": False, "database_backend": backend, "error": f"Database connection failed ({type(exc).__name__})."}


def get_db():
    """FastAPI dependency yielding a database session. Returns 503 when the database is unavailable."""
    try:
        session_factory = get_sessionmaker()
    except RuntimeError as exc:
        logger.error("Database not configured: %s", exc)
        raise HTTPException(status_code=503, detail="Database is not configured. Contact the administrator.")
    db: Session = session_factory()
    try:
        yield db
    finally:
        db.close()
