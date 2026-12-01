"""Extend candidate certificates with preview and explicit sharing metadata.

Revision ID: m9n0o1p2q3r4
Revises: l7m8n9o0p1q2
Create Date: 2026-12-01
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op


revision = "m9n0o1p2q3r4"
down_revision = "l7m8n9o0p1q2"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("certificates", sa.Column("issuer", sa.String(length=200), nullable=True))
    op.add_column("certificates", sa.Column("issue_date", sa.Date(), nullable=True))
    op.add_column("certificates", sa.Column("expiration_date", sa.Date(), nullable=True))
    op.add_column(
        "certificates",
        sa.Column(
            "certificate_type",
            sa.String(length=30),
            nullable=False,
            server_default="unknown",
        ),
    )
    op.add_column(
        "certificates",
        sa.Column(
            "verification_status",
            sa.String(length=20),
            nullable=False,
            server_default="unverified",
        ),
    )
    op.add_column("certificates", sa.Column("preview_metadata", sa.JSON(), nullable=True))
    op.add_column(
        "certificates",
        sa.Column("last_checked_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column("certificates", sa.Column("share_token", sa.String(length=64), nullable=True))
    op.create_index(
        "ix_certificates_share_token",
        "certificates",
        ["share_token"],
        unique=True,
    )

    if op.get_bind().dialect.name == "postgresql":
        op.execute(
            """
            CREATE POLICY certificates_owner_access ON certificates
            FOR ALL
            USING (user_id = current_setting('app.user_id', true))
            WITH CHECK (user_id = current_setting('app.user_id', true))
            """
        )
        op.execute(
            """
            CREATE POLICY certificates_shared_read ON certificates
            FOR SELECT
            USING (share_token IS NOT NULL)
            """
        )
        op.execute("ALTER TABLE certificates ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE certificates FORCE ROW LEVEL SECURITY")


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute("DROP POLICY IF EXISTS certificates_shared_read ON certificates")
        op.execute("DROP POLICY IF EXISTS certificates_owner_access ON certificates")
        op.execute("ALTER TABLE certificates NO FORCE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE certificates DISABLE ROW LEVEL SECURITY")

    op.drop_index("ix_certificates_share_token", table_name="certificates")
    op.drop_column("certificates", "share_token")
    op.drop_column("certificates", "last_checked_at")
    op.drop_column("certificates", "preview_metadata")
    op.drop_column("certificates", "verification_status")
    op.drop_column("certificates", "certificate_type")
    op.drop_column("certificates", "expiration_date")
    op.drop_column("certificates", "issue_date")
    op.drop_column("certificates", "issuer")
