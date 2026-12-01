"""Add organization-scoped recruiter job postings.

Revision ID: l7m8n9o0p1q2
Revises: k6l7m8n9o0p1
Create Date: 2026-12-01
"""
from __future__ import annotations

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects import postgresql


revision = "l7m8n9o0p1q2"
down_revision = "k6l7m8n9o0p1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "ats_jobs",
        sa.Column(
            "id",
            postgresql.UUID(as_uuid=True),
            server_default=sa.text("gen_random_uuid()"),
            nullable=False,
        ),
        sa.Column("organization_id", postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column("created_by", sa.String(length=64), nullable=False),
        sa.Column("title", sa.String(length=200), nullable=False),
        sa.Column("department", sa.String(length=120), nullable=True),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("responsibilities", sa.JSON(), nullable=False),
        sa.Column("required_skills", sa.JSON(), nullable=False),
        sa.Column("preferred_skills", sa.JSON(), nullable=False),
        sa.Column("experience", sa.String(length=200), nullable=True),
        sa.Column("education", sa.String(length=300), nullable=True),
        sa.Column("employment_type", sa.String(length=30), nullable=False),
        sa.Column("location", sa.String(length=200), nullable=False),
        sa.Column("salary_min", sa.Numeric(12, 2), nullable=True),
        sa.Column("salary_max", sa.Numeric(12, 2), nullable=True),
        sa.Column("salary_currency", sa.String(length=3), nullable=True),
        sa.Column("application_deadline", sa.DateTime(timezone=True), nullable=True),
        sa.Column("openings", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("interview_requirements", sa.JSON(), nullable=False),
        sa.Column("application_questions", sa.JSON(), nullable=False),
        sa.Column("required_documents", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(length=20), nullable=False, server_default="draft"),
        sa.Column("published_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.CheckConstraint(
            "status IN ('draft', 'published', 'closed', 'archived')",
            name="ck_ats_jobs_status",
        ),
        sa.CheckConstraint(
            "employment_type IN ('full_time', 'part_time', 'contract', 'temporary', 'internship')",
            name="ck_ats_jobs_employment_type",
        ),
        sa.CheckConstraint("openings > 0", name="ck_ats_jobs_openings_positive"),
        sa.CheckConstraint(
            "salary_min IS NULL OR salary_max IS NULL OR salary_min <= salary_max",
            name="ck_ats_jobs_salary_range",
        ),
        sa.CheckConstraint(
            "(salary_min IS NULL) = (salary_max IS NULL)",
            name="ck_ats_jobs_salary_pair",
        ),
        sa.CheckConstraint(
            "status != 'published' OR published_at IS NOT NULL",
            name="ck_ats_jobs_published_timestamp",
        ),
        sa.ForeignKeyConstraint(["organization_id"], ["organizations.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index("ix_ats_jobs_organization_id", "ats_jobs", ["organization_id"])
    op.create_index("ix_ats_jobs_created_by", "ats_jobs", ["created_by"])
    op.create_index("ix_ats_jobs_status", "ats_jobs", ["status"])

    if op.get_bind().dialect.name == "postgresql":
        op.execute(
            """
            CREATE POLICY ats_jobs_owner ON ats_jobs
            FOR ALL
            USING (
                organization_id IN (
                    SELECT id FROM organizations
                    WHERE created_by = current_setting('app.user_id', true)
                )
            )
            WITH CHECK (
                organization_id IN (
                    SELECT id FROM organizations
                    WHERE created_by = current_setting('app.user_id', true)
                )
                AND created_by = current_setting('app.user_id', true)
            )
            """
        )
        op.execute(
            """
            CREATE POLICY organizations_verified_public ON organizations
            FOR SELECT
            USING (verification_status IN ('domain_verified', 'admin_verified'))
            """
        )
        op.execute(
            """
            CREATE POLICY ats_jobs_published_public ON ats_jobs
            FOR SELECT
            USING (
                status = 'published'
                AND EXISTS (
                    SELECT 1 FROM organizations
                    WHERE organizations.id = ats_jobs.organization_id
                      AND organizations.verification_status IN ('domain_verified', 'admin_verified')
                )
            )
            """
        )
        op.execute("ALTER TABLE ats_jobs ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE ats_jobs FORCE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE organizations ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE organizations FORCE ROW LEVEL SECURITY")


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        op.execute("DROP POLICY IF EXISTS ats_jobs_published_public ON ats_jobs")
        op.execute("DROP POLICY IF EXISTS ats_jobs_owner ON ats_jobs")
        op.execute("ALTER TABLE ats_jobs NO FORCE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE ats_jobs DISABLE ROW LEVEL SECURITY")
        op.execute("DROP POLICY IF EXISTS organizations_verified_public ON organizations")
    op.drop_index("ix_ats_jobs_status", table_name="ats_jobs")
    op.drop_index("ix_ats_jobs_created_by", table_name="ats_jobs")
    op.drop_index("ix_ats_jobs_organization_id", table_name="ats_jobs")
    op.drop_table("ats_jobs")
