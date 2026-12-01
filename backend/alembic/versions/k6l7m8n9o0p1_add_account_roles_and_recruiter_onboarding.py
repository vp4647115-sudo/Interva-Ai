"""Add persistent account roles, organizations, and recruiter onboarding.

Revision ID: k6l7m8n9o0p1
Revises: j5k6l7m8n9o0
Create Date: 2026-12-01
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql


revision = "k6l7m8n9o0p1"
down_revision = "j5k6l7m8n9o0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "account_roles",
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("account_role", sa.String(length=20), nullable=False),
        sa.Column("onboarding_completed", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("onboarding_completed_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column(
            "profile_completion_status",
            sa.String(length=20),
            server_default="not_started",
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint(
            "account_role IN ('candidate', 'recruiter', 'admin')",
            name="ck_account_roles_allowed",
        ),
        sa.CheckConstraint(
            "profile_completion_status IN ('not_started', 'in_progress', 'complete')",
            name="ck_account_roles_completion_status",
        ),
        sa.PrimaryKeyConstraint("user_id"),
    )
    op.execute(
        """
        INSERT INTO account_roles (
            user_id, account_role, onboarding_completed,
            onboarding_completed_at, profile_completion_status
        )
        SELECT
            supabase_user_id,
            'candidate',
            onboarding_completed,
            onboarding_completed_at,
            CASE WHEN onboarding_completed THEN 'complete' ELSE 'in_progress' END
        FROM candidate_profiles
        """
    )

    op.create_table(
        "organizations",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("name", sa.String(length=200), nullable=False),
        sa.Column("website", sa.String(length=500), nullable=False),
        sa.Column("email_domain", sa.String(length=253), nullable=False),
        sa.Column("location", sa.String(length=200), nullable=False),
        sa.Column("industry", sa.String(length=120), nullable=False),
        sa.Column("size", sa.String(length=60), nullable=False),
        sa.Column("linkedin_url", sa.String(length=500), nullable=True),
        sa.Column("registration_information", sa.Text(), nullable=True),
        sa.Column("logo_storage_key", sa.String(length=500), nullable=True),
        sa.Column("created_by", sa.String(length=64), nullable=False),
        sa.Column(
            "verification_status",
            sa.String(length=30),
            server_default="pending_review",
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_organizations_email_domain", "organizations", ["email_domain"])
    op.create_index("ix_organizations_created_by", "organizations", ["created_by"])

    op.create_table(
        "organization_members",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("organization_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("organization_role", sa.String(length=30), server_default="owner", nullable=False),
        sa.Column("status", sa.String(length=20), server_default="active", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint(
            "organization_role IN ('owner', 'admin', 'recruiter', "
            "'hiring_manager', 'interviewer', 'viewer')",
            name="ck_org_members_allowed_roles",
        ),
        sa.CheckConstraint(
            "status IN ('active', 'pending', 'suspended')",
            name="ck_org_members_allowed_status",
        ),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
        sa.UniqueConstraint("organization_id", "user_id", name="uq_org_members_org_user"),
    )
    op.create_index("ix_organization_members_organization_id", "organization_members", ["organization_id"])
    op.create_index("ix_organization_members_user_id", "organization_members", ["user_id"])

    op.create_table(
        "recruiter_profiles",
        sa.Column("user_id", sa.String(length=64), nullable=False),
        sa.Column("organization_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("full_name", sa.String(length=200), nullable=False),
        sa.Column("official_email", sa.String(length=320), nullable=False),
        sa.Column("mobile_number", sa.String(length=32), nullable=False),
        sa.Column("mobile_verified", sa.Boolean(), server_default=sa.false(), nullable=False),
        sa.Column("job_title", sa.String(length=120), nullable=False),
        sa.Column("department", sa.String(length=120), nullable=True),
        sa.Column("linkedin_url", sa.String(length=500), nullable=True),
        sa.Column("work_experience", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("user_id"),
        sa.UniqueConstraint("organization_id"),
    )

    if op.get_bind().dialect.name == "postgresql":
        op.execute(
            """
            CREATE POLICY account_roles_self ON account_roles
            USING (user_id = current_setting('app.user_id', true))
            WITH CHECK (user_id = current_setting('app.user_id', true))
            """
        )
        op.execute(
            """
            CREATE POLICY organizations_owner ON organizations
            FOR ALL
            USING (created_by = current_setting('app.user_id', true))
            WITH CHECK (created_by = current_setting('app.user_id', true))
            """
        )
        op.execute(
            """
            CREATE POLICY organization_members_self ON organization_members
            FOR ALL
            USING (user_id = current_setting('app.user_id', true))
            WITH CHECK (
                user_id = current_setting('app.user_id', true)
                AND organization_id IN (
                    SELECT id FROM organizations
                    WHERE created_by = current_setting('app.user_id', true)
                )
            )
            """
        )
        op.execute(
            """
            CREATE POLICY recruiter_profiles_self ON recruiter_profiles
            FOR ALL
            USING (user_id = current_setting('app.user_id', true))
            WITH CHECK (
                user_id = current_setting('app.user_id', true)
                AND organization_id IN (
                    SELECT organization_id FROM organization_members
                    WHERE user_id = current_setting('app.user_id', true)
                      AND status = 'active'
                )
            )
            """
        )
        for table in ("account_roles", "organizations", "organization_members", "recruiter_profiles"):
            op.execute(f"ALTER TABLE {table} ENABLE ROW LEVEL SECURITY")
            op.execute(f"ALTER TABLE {table} FORCE ROW LEVEL SECURITY")


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        for table, policy in (
            ("recruiter_profiles", "recruiter_profiles_self"),
            ("organization_members", "organization_members_self"),
            ("organizations", "organizations_owner"),
            ("account_roles", "account_roles_self"),
        ):
            op.execute(f"DROP POLICY IF EXISTS {policy} ON {table}")
            op.execute(f"ALTER TABLE {table} NO FORCE ROW LEVEL SECURITY")
            op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY")
    op.drop_table("recruiter_profiles")
    op.drop_index("ix_organization_members_user_id", table_name="organization_members")
    op.drop_index("ix_organization_members_organization_id", table_name="organization_members")
    op.drop_table("organization_members")
    op.drop_index("ix_organizations_created_by", table_name="organizations")
    op.drop_index("ix_organizations_email_domain", table_name="organizations")
    op.drop_table("organizations")
    op.drop_table("account_roles")
