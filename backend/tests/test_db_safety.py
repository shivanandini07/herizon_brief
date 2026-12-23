import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.database.session import Base
from app.models.entities import Project
from db_safety import CONFIRM_ENV, UnsafeTestDatabase, assert_safe_to_reset


def _sqlite(path):
    return create_engine(f"sqlite:///{path}", connect_args={"check_same_thread": False})


def test_refuses_without_explicit_confirmation(tmp_path, monkeypatch):
    monkeypatch.delenv(CONFIRM_ENV, raising=False)
    with pytest.raises(UnsafeTestDatabase, match=CONFIRM_ENV):
        assert_safe_to_reset(_sqlite(tmp_path / "briefready_test.db"))


def test_refuses_database_not_named_for_testing(tmp_path, monkeypatch):
    monkeypatch.setenv(CONFIRM_ENV, "1")
    with pytest.raises(UnsafeTestDatabase, match="must contain 'test'"):
        assert_safe_to_reset(_sqlite(tmp_path / "briefready.db"))


def test_refuses_when_database_is_the_application_database(tmp_path, monkeypatch):
    monkeypatch.setenv(CONFIRM_ENV, "1")
    engine = _sqlite(tmp_path / "briefready_test.db")
    with pytest.raises(UnsafeTestDatabase, match="application database"):
        assert_safe_to_reset(engine, app_database_url=f"sqlite:///{tmp_path / 'briefready_test.db'}")


def test_refuses_when_project_data_exists(tmp_path, monkeypatch):
    monkeypatch.setenv(CONFIRM_ENV, "1")
    engine = _sqlite(tmp_path / "briefready_test.db")
    Base.metadata.create_all(bind=engine)
    with sessionmaker(bind=engine)() as db:
        db.add(Project(title="Client data that must survive", domain="Web Development", status="draft"))
        db.commit()
    with pytest.raises(UnsafeTestDatabase, match="already holds 1 project row"):
        assert_safe_to_reset(engine)


def test_allows_an_empty_named_test_database(tmp_path, monkeypatch):
    monkeypatch.setenv(CONFIRM_ENV, "1")
    assert_safe_to_reset(_sqlite(tmp_path / "briefready_test.db"), app_database_url="postgresql://x/briefready")
