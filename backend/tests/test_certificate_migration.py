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
    / "m9n0o1p2q3r4_certificate_preview_sharing.py"
)


def _load_migration():
    spec = importlib.util.spec_from_file_location("certificate_migration", MIGRATION_PATH)
    if spec is None or spec.loader is None:
        raise RuntimeError("Unable to load certificate migration.")
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def _run_migration(connection: sa.Connection, module, method: str) -> None:
    with Operations.context(MigrationContext.configure(connection)):
        getattr(module, method)()


def test_certificate_migration_upgrades_and_downgrades() -> None:
    engine = sa.create_engine("sqlite:///:memory:")
    with engine.begin() as connection:
        connection.execute(
            sa.text(
                """
                CREATE TABLE certificates (
                    id UUID PRIMARY KEY,
                    user_id VARCHAR(64) NOT NULL,
                    name VARCHAR(200) NOT NULL,
                    link VARCHAR(500),
                    cert_id VARCHAR(100),
                    storage_key VARCHAR(500),
                    created_at DATETIME NOT NULL
                )
                """
            )
        )
        connection.execute(
            sa.text(
                """
                INSERT INTO certificates (id, user_id, name, created_at)
                VALUES ('legacy-id', 'candidate-1', 'Legacy certificate', CURRENT_TIMESTAMP)
                """
            )
        )
        migration = _load_migration()

        _run_migration(connection, migration, "upgrade")
        inspector = sa.inspect(connection)
        columns = {column["name"] for column in inspector.get_columns("certificates")}
        assert {
            "issuer",
            "issue_date",
            "expiration_date",
            "certificate_type",
            "verification_status",
            "preview_metadata",
            "last_checked_at",
            "share_token",
        }.issubset(columns)
        assert "ix_certificates_share_token" in {
            index["name"] for index in inspector.get_indexes("certificates")
        }
        legacy = connection.execute(
            sa.text(
                "SELECT name, certificate_type, verification_status FROM certificates WHERE id = 'legacy-id'"
            )
        ).one()
        assert legacy == ("Legacy certificate", "unknown", "unverified")

        _run_migration(connection, migration, "downgrade")
        remaining_columns = {
            column["name"] for column in sa.inspect(connection).get_columns("certificates")
        }
        assert "share_token" not in remaining_columns
        assert {"id", "user_id", "name", "link", "cert_id", "storage_key"}.issubset(
            remaining_columns
        )
    engine.dispose()
