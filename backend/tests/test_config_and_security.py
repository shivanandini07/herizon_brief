import pytest
from fastapi.testclient import TestClient

from app import config as config_module
from app.config import Settings
from app.database import session as db_session
from app import main as app_main
from app.main import app


def test_postgres_urls_use_psycopg_driver():
    assert Settings(database_url="postgresql://u:p@host:5432/db").resolved_database_url == "postgresql+psycopg://u:p@host:5432/db"
    assert Settings(database_url="postgres://u:p@host/db").resolved_database_url == "postgresql+psycopg://u:p@host/db"


def test_local_default_is_sqlite_file(monkeypatch):
    monkeypatch.setattr(config_module, "IS_VERCEL", False)
    assert Settings(database_url="").resolved_database_url == "sqlite:///./briefready.db"


def test_vercel_without_database_url_refuses_filesystem_fallback(monkeypatch):
    monkeypatch.setattr(config_module, "IS_VERCEL", True)
    with pytest.raises(RuntimeError, match="DATABASE_URL is required"):
        _ = Settings(database_url="").resolved_database_url


def test_cors_allows_configured_origin_and_rejects_others(monkeypatch):
    monkeypatch.setattr(app_main, "init_db", lambda: None)
    with TestClient(app) as client:
        allowed = client.options(
            "/api/health",
            headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "GET"},
        )
        assert allowed.headers.get("access-control-allow-origin") == "http://localhost:5173"

        blocked = client.options(
            "/api/health",
            headers={"Origin": "https://evil.vercel.app", "Access-Control-Request-Method": "GET"},
        )
        assert "access-control-allow-origin" not in {k.lower() for k in blocked.headers}


def test_api_returns_503_when_database_not_configured(monkeypatch):
    monkeypatch.setattr(config_module, "IS_VERCEL", True)
    monkeypatch.setattr(config_module.settings, "database_url", "")
    db_session.get_engine.cache_clear()
    db_session.get_sessionmaker.cache_clear()
    try:
        with TestClient(app) as client:
            res = client.get("/api/projects")
            assert res.status_code == 503
            assert "not configured" in res.json()["detail"]

            health = client.get("/api/health/db")
            assert health.status_code == 200
            assert health.json()["connected"] is False
    finally:
        db_session.get_engine.cache_clear()
        db_session.get_sessionmaker.cache_clear()


def test_verify_evidence_downgrades_ungrounded_claims():
    from app.agents.requirement_pipeline import verify_analysis_evidence
    from app.schemas.analysis import AIRequirement
    from test_api_and_pipeline import _mock_output  # same directory; pytest prepends tests/ to sys.path

    out = _mock_output()
    out.requirements = [
        AIRequirement(classification="Confirmed", description="a", evidence="quoted text", explanation="e"),
        AIRequirement(classification="Confirmed", description="b", evidence="not in source", explanation="e"),
        AIRequirement(classification="Missing", description="c", evidence="should be cleared", explanation="e"),
    ]
    res = verify_analysis_evidence(out, "The client wrote:  quoted   TEXT here.")
    assert res.requirements[0].classification == "Confirmed"
    assert res.requirements[1].classification == "Unclear"
    assert res.requirements[2].evidence is None


def test_unhandled_error_is_json_and_keeps_cors_headers(monkeypatch):
    from app.api.routes import projects as routes

    async def boom():
        raise RuntimeError("simulated failure")

    monkeypatch.setattr(app_main, "init_db", lambda: None)
    monkeypatch.setattr(routes, "test_ai_connection", boom)
    with TestClient(app, raise_server_exceptions=False) as client:
        res = client.get("/api/health/ai", headers={"Origin": "http://localhost:5173"})
        assert res.status_code == 500
        assert res.json()["detail"].startswith("Internal server error")
        assert res.headers.get("access-control-allow-origin") == "http://localhost:5173"


def test_non_vercel_production_requires_database_url(monkeypatch):
    # Previously a non-Vercel production start silently used ./briefready.db.
    monkeypatch.setattr(config_module, "IS_VERCEL", False)
    with pytest.raises(RuntimeError, match="DATABASE_URL is required"):
        _ = Settings(app_env="production", database_url="").resolved_database_url


def test_production_rejects_sqlite(monkeypatch):
    monkeypatch.setattr(config_module, "IS_VERCEL", False)
    with pytest.raises(RuntimeError, match="Production requires PostgreSQL"):
        _ = Settings(app_env="production", database_url="sqlite:///./x.db").resolved_database_url


def test_development_may_use_sqlite_when_explicit(monkeypatch):
    monkeypatch.setattr(config_module, "IS_VERCEL", False)
    assert Settings(app_env="development", database_url="sqlite:///./x.db").resolved_database_url == "sqlite:///./x.db"


def test_is_postgres_does_not_hide_configuration_errors(monkeypatch):
    # Previously is_postgres returned False and hid the missing-database error.
    monkeypatch.setattr(config_module, "IS_VERCEL", True)
    with pytest.raises(RuntimeError):
        _ = Settings(database_url="").is_postgres


def test_backend_label_reports_unconfigured_instead_of_raising(monkeypatch):
    monkeypatch.setattr(config_module, "IS_VERCEL", True)
    assert Settings(database_url="").database_backend_label() == "unconfigured"
    assert Settings(database_url="postgresql://u:p@h/db").database_backend_label() == "postgresql"
