from __future__ import annotations

import importlib.util
from pathlib import Path

import sqlalchemy as sa
from alembic.migration import MigrationContext
from alembic.operations import Operations

MIGRATIONS = Path(__file__).parents[1] / "alembic" / "versions"


def _load_migration(name: str, path: Path):
    spec = importlib.util.spec_from_file_location(name, path)
    if spec is None or spec.loader is None:
        raise RuntimeError(f"Unable to load migration {path.name}")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _run_migration(connection: sa.Connection, module, method: str) -> None:
    with Operations.context(MigrationContext.configure(connection)):
        getattr(module, method)()


def test_account_role_migration_backfills_candidates_and_downgrades() -> None:
    engine = sa.create_engine("sqlite:///:memory:")
    with engine.begin() as connection:
        connection.execute(
            sa.text(
                """
                CREATE TABLE candidate_profiles (
                    supabase_user_id VARCHAR(64) PRIMARY KEY,
                    onboarding_completed BOOLEAN NOT NULL DEFAULT 0,
                    onboarding_completed_at DATETIME
                )
                """
            )
        )
        connection.execute(
            sa.text(
                """
                INSERT INTO candidate_profiles
                    (supabase_user_id, onboarding_completed)
                VALUES ('existing-candidate', 1)
                """
            )
        )

        flag_migration = _load_migration(
            "ats_feature_flag_migration",
            MIGRATIONS / "j5k6l7m8n9o0_add_ats_feature_flag.py",
        )
        account_migration = _load_migration(
            "account_roles_migration",
            MIGRATIONS / "k6l7m8n9o0p1_add_account_roles_and_recruiter_onboarding.py",
        )
        _run_migration(connection, flag_migration, "upgrade")
        _run_migration(connection, account_migration, "upgrade")

        row = connection.execute(
            sa.text(
                """
                SELECT account_role, onboarding_completed, profile_completion_status
                FROM account_roles WHERE user_id = 'existing-candidate'
                """
            )
        ).one()
        assert row == ("candidate", 1, "complete")

        _run_migration(connection, account_migration, "downgrade")
        assert "account_roles" not in sa.inspect(connection).get_table_names()
        _run_migration(connection, flag_migration, "downgrade")
        assert "feature_flags" not in sa.inspect(connection).get_table_names()
    engine.dispose()
