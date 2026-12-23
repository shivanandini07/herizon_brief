import os

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app import main as app_main
from app.config import settings
from app.database import session as db_session
from app.database.session import Base, get_db
from app.main import app
from app.security import OWNER_HEADER
from db_safety import assert_safe_to_reset

TEST_OWNER_TOKEN = "test-owner-token-0123456789abcdef0123456789"


def _normalise(url: str) -> str:
    if url.startswith("postgres://") or url.startswith("postgresql://"):
        return "postgresql+psycopg://" + url.split("://", 1)[1]
    return url


@pytest.fixture()
def client(tmp_path, monkeypatch):
    """Isolated database per test.

    Default: a fresh temporary SQLite file. TEST_DATABASE_URL may point at a Postgres test database;
    it is only reset when every guard in db_safety.assert_safe_to_reset passes. Real data is never touched.
    """
    url = os.environ.get("TEST_DATABASE_URL", "").strip()
    if url:
        test_engine = create_engine(_normalise(url), pool_pre_ping=True, connect_args={"prepare_threshold": None})
        assert_safe_to_reset(test_engine, app_database_url=settings.database_url)
    else:
        test_engine = create_engine(
            f"sqlite:///{tmp_path / 'test_briefready.db'}", connect_args={"check_same_thread": False}
        )
    TestingSession = sessionmaker(bind=test_engine, autoflush=False, autocommit=False, expire_on_commit=False)
    Base.metadata.drop_all(bind=test_engine)
    Base.metadata.create_all(bind=test_engine)

    def override_get_db():
        db = TestingSession()
        try:
            yield db
        finally:
            db.close()

    app.dependency_overrides[get_db] = override_get_db
    # Never let the app initialise or read the developer's real database during tests.
    monkeypatch.setattr(app_main, "init_db", lambda: None)
    monkeypatch.setattr(db_session, "get_engine", lambda: test_engine)
    with TestClient(app) as c:
        c.headers.update({OWNER_HEADER: TEST_OWNER_TOKEN})
        yield c
    app.dependency_overrides.clear()
    # Tear down only what this test created. The guard above already proved this database was an empty
    # disposable test database, so removing the test tables cannot remove anyone's data.
    Base.metadata.drop_all(bind=test_engine)
    test_engine.dispose()
