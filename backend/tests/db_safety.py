"""Guard for destructive test setup.

Tests reset tables (drop and recreate). That is only ever allowed on a disposable database that:
  * is named explicitly for testing (its name contains "test"),
  * is not the application's configured database,
  * contains no project data, and
  * the operator has opted in with BRIEFREADY_ALLOW_TEST_DB_RESET=1.
Anything else raises before a single table is touched.
"""

import os

from sqlalchemy import inspect, text
from sqlalchemy.engine import Engine
from sqlalchemy.engine.url import make_url

CONFIRM_ENV = "BRIEFREADY_ALLOW_TEST_DB_RESET"


class UnsafeTestDatabase(RuntimeError):
    pass


def assert_safe_to_reset(engine: Engine, app_database_url: str = "") -> None:
    if os.environ.get(CONFIRM_ENV) != "1":
        raise UnsafeTestDatabase(f"Refusing to reset tables: set {CONFIRM_ENV}=1 to confirm a disposable test database.")

    target = make_url(str(engine.url))
    # Check the file or database name only: a directory such as "/tmp/test-run/" must not make a real DB look like a test DB.
    name = os.path.basename(target.database or "").lower()
    if "test" not in name:
        raise UnsafeTestDatabase(f"Refusing to reset database '{target.database}': its name must contain 'test'.")

    if app_database_url:
        app = make_url(app_database_url)
        if (app.host, app.port, app.database) == (target.host, target.port, target.database):
            raise UnsafeTestDatabase("Refusing to reset: the test database is the application database.")

    insp = inspect(engine)
    if "projects" in insp.get_table_names():
        with engine.connect() as conn:
            rows = conn.execute(text("SELECT COUNT(*) FROM projects")).scalar() or 0
        if rows:
            raise UnsafeTestDatabase(
                f"Refusing to reset: the test database already holds {rows} project row(s). Use an empty database."
            )
