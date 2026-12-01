from __future__ import annotations

import importlib.util
from pathlib import Path

import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations

MIGRATION_PATH = (
    Path(__file__).parents[1]
    / "alembic"
    / "versions"
    / "l7m8n9o0p1q2_add_ats_jobs.py"
)


def _load_migration():
    spec = importlib.util.spec_from_file_location("ats_jobs_migration", MIGRATION_PATH)
    if spec is None or spec.loader is None:
        raise RuntimeError("Unable to load ATS jobs migration.")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _run_migration(connection: sa.Connection, module, method: str) -> None:
    with Operations.context(MigrationContext.configure(connection)):
        getattr(module, method)()


def test_ats_jobs_migration_upgrades_and_downgrades() -> None:
    engine = sa.create_engine("sqlite:///:memory:")
    with engine.begin() as connection:
        connection.execute(sa.text("CREATE TABLE organizations (id UUID PRIMARY KEY)"))
        migration = _load_migration()

        _run_migration(connection, migration, "upgrade")
        inspector = sa.inspect(connection)
        assert "ats_jobs" in inspector.get_table_names()
        assert {
            "organization_id",
            "application_questions",
            "required_documents",
            "status",
        }.issubset({column["name"] for column in inspector.get_columns("ats_jobs")})
        assert {index["name"] for index in inspector.get_indexes("ats_jobs")} == {
            "ix_ats_jobs_organization_id",
            "ix_ats_jobs_created_by",
            "ix_ats_jobs_status",
        }

        _run_migration(connection, migration, "downgrade")
        assert "ats_jobs" not in sa.inspect(connection).get_table_names()
        assert "organizations" in sa.inspect(connection).get_table_names()
    engine.dispose()
