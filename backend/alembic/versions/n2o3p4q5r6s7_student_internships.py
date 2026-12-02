"""Add student internship listings, saves, and applications.

Revision ID: n2o3p4q5r6s7
Revises: m9n0o1p2q3r4
"""
from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal

import sqlalchemy as sa
from alembic import op


revision = "n2o3p4q5r6s7"
down_revision = "m9n0o1p2q3r4"
branch_labels = None
depends_on = None

_NAMESPACE = uuid.UUID("cc8000e9-5db9-4d12-9911-f8f2f268e752")


def _id(name: str) -> uuid.UUID:
    return uuid.uuid5(_NAMESPACE, name)


companies = sa.Table(
    "internship_companies",
    sa.MetaData(),
    sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
    sa.Column("name", sa.String(200), nullable=False),
    sa.Column("logo_url", sa.String(500)),
    sa.Column("website", sa.String(500)),
    sa.Column("about", sa.Text(), nullable=False),
    sa.Column("location", sa.String(200)),
    sa.Column("verified", sa.Boolean(), nullable=False),
)

internships = sa.Table(
    "internships",
    sa.MetaData(),
    sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
    sa.Column("company_id", sa.Uuid(as_uuid=True), nullable=False),
    sa.Column("title", sa.String(200), nullable=False),
    sa.Column("description", sa.Text(), nullable=False),
    sa.Column("responsibilities", sa.JSON(), nullable=False),
    sa.Column("requirements", sa.JSON(), nullable=False),
    sa.Column("skills", sa.JSON(), nullable=False),
    sa.Column("domain", sa.String(80), nullable=False),
    sa.Column("work_mode", sa.String(20), nullable=False),
    sa.Column("internship_type", sa.String(20), nullable=False),
    sa.Column("experience_level", sa.String(30), nullable=False),
    sa.Column("location", sa.String(200), nullable=False),
    sa.Column("duration_months", sa.Integer(), nullable=False),
    sa.Column("stipend_min", sa.Numeric(12, 2)),
    sa.Column("stipend_max", sa.Numeric(12, 2)),
    sa.Column("is_paid", sa.Boolean(), nullable=False),
    sa.Column("openings", sa.Integer(), nullable=False),
    sa.Column("deadline", sa.DateTime(timezone=True)),
    sa.Column("posted_at", sa.DateTime(timezone=True), nullable=False),
    sa.Column("status", sa.String(20), nullable=False),
    sa.Column("eligibility", sa.JSON(), nullable=False),
    sa.Column("screening_questions", sa.JSON(), nullable=False),
    sa.Column("perks", sa.JSON(), nullable=False),
    sa.Column("selection_process", sa.JSON(), nullable=False),
)


def upgrade() -> None:
    op.create_table(
        "internship_companies",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "organization_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("organizations.id", ondelete="SET NULL"),
            nullable=True,
            unique=True,
        ),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column("logo_url", sa.String(500), nullable=True),
        sa.Column("website", sa.String(500), nullable=True),
        sa.Column("about", sa.Text(), nullable=False, server_default=""),
        sa.Column("location", sa.String(200), nullable=True),
        sa.Column("verified", sa.Boolean(), nullable=False, server_default=sa.false()),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
    )
    op.create_table(
        "internships",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "company_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("internship_companies.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("title", sa.String(200), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("responsibilities", sa.JSON(), nullable=False),
        sa.Column("requirements", sa.JSON(), nullable=False),
        sa.Column("skills", sa.JSON(), nullable=False),
        sa.Column("domain", sa.String(80), nullable=False),
        sa.Column("work_mode", sa.String(20), nullable=False),
        sa.Column("internship_type", sa.String(20), nullable=False, server_default="full_time"),
        sa.Column("experience_level", sa.String(30), nullable=False, server_default="beginner"),
        sa.Column("location", sa.String(200), nullable=False),
        sa.Column("duration_months", sa.Integer(), nullable=False),
        sa.Column("stipend_min", sa.Numeric(12, 2), nullable=True),
        sa.Column("stipend_max", sa.Numeric(12, 2), nullable=True),
        sa.Column("is_paid", sa.Boolean(), nullable=False),
        sa.Column("openings", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("deadline", sa.DateTime(timezone=True), nullable=True),
        sa.Column("posted_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("status", sa.String(20), nullable=False, server_default="pending"),
        sa.Column("eligibility", sa.JSON(), nullable=False),
        sa.Column("screening_questions", sa.JSON(), nullable=False),
        sa.Column("perks", sa.JSON(), nullable=False),
        sa.Column("selection_process", sa.JSON(), nullable=False),
        sa.CheckConstraint(
            "status IN ('draft', 'pending', 'active', 'closed')",
            name="ck_internships_status",
        ),
        sa.CheckConstraint(
            "work_mode IN ('remote', 'onsite', 'hybrid')",
            name="ck_internships_work_mode",
        ),
        sa.CheckConstraint(
            "internship_type IN ('full_time', 'part_time')",
            name="ck_internships_type",
        ),
        sa.CheckConstraint("duration_months > 0", name="ck_internships_duration_positive"),
        sa.CheckConstraint(
            "stipend_min IS NULL OR stipend_max IS NULL OR stipend_min <= stipend_max",
            name="ck_internships_stipend_range",
        ),
    )
    op.create_index("ix_internships_domain", "internships", ["domain"])
    op.create_index("ix_internships_work_mode", "internships", ["work_mode"])
    op.create_index("ix_internships_deadline", "internships", ["deadline"])
    op.create_index("ix_internships_status", "internships", ["status"])

    op.create_table(
        "saved_internships",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column("student_id", sa.String(64), nullable=False),
        sa.Column(
            "internship_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("internships.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.UniqueConstraint("student_id", "internship_id", name="uq_saved_internship_student_listing"),
    )
    op.create_index("ix_saved_internships_student", "saved_internships", ["student_id"])

    op.create_table(
        "internship_applications",
        sa.Column("id", sa.Uuid(as_uuid=True), primary_key=True),
        sa.Column(
            "internship_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("internships.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column(
            "company_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("internship_companies.id", ondelete="CASCADE"),
            nullable=False,
        ),
        sa.Column("student_id", sa.String(64), nullable=False),
        sa.Column(
            "resume_id",
            sa.Uuid(as_uuid=True),
            sa.ForeignKey("resumes.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("cover_note", sa.Text(), nullable=True),
        sa.Column("answers", sa.JSON(), nullable=False),
        sa.Column("status", sa.String(30), nullable=False, server_default="applied"),
        sa.Column("applied_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.func.now(), nullable=False),
        sa.Column("status_history", sa.JSON(), nullable=False),
        sa.UniqueConstraint(
            "student_id", "internship_id", name="uq_internship_application_student_listing"
        ),
        sa.CheckConstraint(
            "status IN ('applied', 'under_review', 'shortlisted', 'interview_scheduled', 'offered', 'rejected', 'withdrawn')",
            name="ck_internship_application_status",
        ),
    )
    op.create_index(
        "ix_internship_applications_student", "internship_applications", ["student_id"]
    )

    now = datetime.now(timezone.utc)
    company_names = [
        ("Northstar Labs", "Building tools that help teams work smarter.", "Bengaluru"),
        ("Pixel & Co.", "A product design studio for ambitious ideas.", "Remote"),
        ("Terra Data", "Making useful insights from complex data.", "Mumbai"),
        ("Brightside Health", "Digital-first care with people at its center.", "Remote"),
        ("Orbit Finance", "Thoughtful financial tools for everyone.", "Pune"),
        ("Greenfield Studio", "Creating a more sustainable built world.", "Delhi"),
        ("CloudCraft", "Reliable cloud software for growing businesses.", "Remote"),
        ("Good Things Media", "Stories and campaigns with a positive impact.", "Hyderabad"),
        ("Nova Learning", "Learning experiences that unlock potential.", "Remote"),
        ("Waypoint Robotics", "Automation for real-world challenges.", "Chennai"),
        ("Cedar People", "Human-centered recruiting and workplace tools.", "Remote"),
        ("Bluebird Commerce", "Helping independent brands grow online.", "Jaipur"),
    ]
    op.bulk_insert(
        companies,
        [
            {
                "id": _id(f"company-{index}"),
                "name": name,
                "logo_url": None,
                "website": None,
                "about": about,
                "location": location,
                "verified": True,
            }
            for index, (name, about, location) in enumerate(company_names, start=1)
        ],
    )

    listing_data = [
        ("Frontend Developer Intern", "Web Development", "remote", "Remote", 3, 12000, 18000, ["React", "TypeScript", "CSS"], "Build accessible product experiences with a small engineering team."),
        ("Product Design Intern", "Design", "hybrid", "Bengaluru", 3, 10000, 16000, ["Figma", "Prototyping", "User research"], "Help shape simple, thoughtful experiences from research to prototype."),
        ("Data Analyst Intern", "Data", "onsite", "Mumbai", 2, 8000, 14000, ["SQL", "Python", "Excel"], "Explore customer and product data and share useful findings."),
        ("Machine Learning Intern", "AI/ML", "remote", "Remote", 6, 18000, 28000, ["Python", "Machine learning", "Pandas"], "Support experiments that improve patient-facing digital tools."),
        ("Finance Operations Intern", "Finance", "hybrid", "Pune", 3, 10000, 15000, ["Excel", "Financial analysis", "Communication"], "Help the finance team improve reporting and operating workflows."),
        ("Sustainability Research Intern", "Other", "onsite", "Delhi", 2, 7000, 12000, ["Research", "Writing", "Data analysis"], "Research practical sustainability opportunities for active projects."),
        ("Cloud Engineering Intern", "Web Development", "remote", "Remote", 6, 20000, 30000, ["Python", "AWS", "Docker"], "Work on dependable cloud services and internal developer tooling."),
        ("Content & Social Intern", "Marketing", "hybrid", "Hyderabad", 3, 9000, 14000, ["Writing", "Social media", "Canva"], "Plan and create useful stories for a growing media brand."),
        ("Learning Experience Intern", "Other", "remote", "Remote", 3, 10000, 16000, ["Writing", "Research", "Figma"], "Help learners move through clear, engaging digital lessons."),
        ("Robotics Software Intern", "App Development", "onsite", "Chennai", 6, 16000, 26000, ["Python", "C++", "Robotics"], "Prototype software for robotics systems and test it with the team."),
        ("People Operations Intern", "HR", "remote", "Remote", 2, 8000, 12000, ["Communication", "Organization", "Excel"], "Support candidate experience and people operations projects."),
        ("Growth Marketing Intern", "Marketing", "hybrid", "Jaipur", 3, 10000, 18000, ["Marketing", "Analytics", "Copywriting"], "Help independent brands find and connect with new customers."),
    ]
    op.bulk_insert(
        internships,
        [
            {
                "id": _id(f"internship-{index}"),
                "company_id": _id(f"company-{index}"),
                "title": title,
                "description": description,
                "responsibilities": [
                    description,
                    "Collaborate with teammates and share progress regularly.",
                    "Present your work and learning at the end of the internship.",
                ],
                "requirements": [
                    "Currently pursuing a diploma or undergraduate degree.",
                    "Curious, dependable, and comfortable learning on the job.",
                ],
                "skills": skills,
                "domain": domain,
                "work_mode": mode,
                "internship_type": "part_time" if index in {2, 8, 11} else "full_time",
                "experience_level": "beginner",
                "location": location,
                "duration_months": duration,
                "stipend_min": Decimal(minimum),
                "stipend_max": Decimal(maximum),
                "is_paid": True,
                "openings": 2 if index % 3 else 1,
                "deadline": now + timedelta(days=14 + index),
                "posted_at": now - timedelta(days=index % 6),
                "status": "active",
                "eligibility": {"years": ["diploma", "1", "2", "3", "4"], "branches": ["any"]},
                "screening_questions": (
                    [{"id": "motivation", "prompt": "What interests you about this internship?", "required": True}]
                    if index in {1, 4, 7}
                    else []
                ),
                "perks": ["Mentorship from the team", "Certificate on completion", "Flexible learning environment"],
                "selection_process": ["Application review", "Conversation with the team", "Final decision"],
            }
            for index, (title, domain, mode, location, duration, minimum, maximum, skills, description)
            in enumerate(listing_data, start=1)
        ],
    )

    if op.get_bind().dialect.name == "postgresql":
        op.execute(
            "CREATE POLICY internships_public_active ON internships FOR SELECT "
            "USING (status = 'active' OR EXISTS (SELECT 1 FROM internship_applications "
            "WHERE internship_id = internships.id "
            "AND student_id = current_setting('app.user_id', true)) "
            "OR EXISTS (SELECT 1 FROM saved_internships "
            "WHERE internship_id = internships.id "
            "AND student_id = current_setting('app.user_id', true)))"
        )
        op.execute(
            "CREATE POLICY internships_recruiter_owner ON internships FOR ALL "
            "USING (EXISTS (SELECT 1 FROM internship_companies c "
            "JOIN organization_members m ON m.organization_id = c.organization_id "
            "WHERE c.id = internships.company_id "
            "AND m.user_id = current_setting('app.user_id', true) "
            "AND m.status = 'active')) "
            "WITH CHECK (EXISTS (SELECT 1 FROM internship_companies c "
            "JOIN organization_members m ON m.organization_id = c.organization_id "
            "WHERE c.id = internships.company_id "
            "AND m.user_id = current_setting('app.user_id', true) "
            "AND m.status = 'active'))"
        )
        op.execute(
            "CREATE POLICY internships_admin_manage ON internships FOR ALL "
            "USING (current_setting('app.user_role', true) = 'admin') "
            "WITH CHECK (current_setting('app.user_role', true) = 'admin')"
        )
        op.execute("ALTER TABLE internships ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE internships FORCE ROW LEVEL SECURITY")
        op.execute(
            "CREATE POLICY saved_internships_owner ON saved_internships FOR ALL "
            "USING (student_id = current_setting('app.user_id', true)) "
            "WITH CHECK (student_id = current_setting('app.user_id', true))"
        )
        op.execute("ALTER TABLE saved_internships ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE saved_internships FORCE ROW LEVEL SECURITY")
        op.execute(
            "CREATE POLICY internship_applications_owner ON internship_applications FOR ALL "
            "USING (student_id = current_setting('app.user_id', true) "
            "OR EXISTS (SELECT 1 FROM internship_companies c "
            "JOIN organization_members m ON m.organization_id = c.organization_id "
            "WHERE c.id = internship_applications.company_id "
            "AND m.user_id = current_setting('app.user_id', true) "
            "AND m.status = 'active')) "
            "WITH CHECK (student_id = current_setting('app.user_id', true))"
        )
        op.execute("ALTER TABLE internship_applications ENABLE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE internship_applications FORCE ROW LEVEL SECURITY")


def downgrade() -> None:
    if op.get_bind().dialect.name == "postgresql":
        for table, policy in (
            ("internship_applications", "internship_applications_owner"),
            ("saved_internships", "saved_internships_owner"),
        ):
            op.execute(f"DROP POLICY IF EXISTS {policy} ON {table}")
            op.execute(f"ALTER TABLE {table} NO FORCE ROW LEVEL SECURITY")
            op.execute(f"ALTER TABLE {table} DISABLE ROW LEVEL SECURITY")
        op.execute("DROP POLICY IF EXISTS internships_public_active ON internships")
        op.execute("DROP POLICY IF EXISTS internships_recruiter_owner ON internships")
        op.execute("DROP POLICY IF EXISTS internships_admin_manage ON internships")
        op.execute("ALTER TABLE internships NO FORCE ROW LEVEL SECURITY")
        op.execute("ALTER TABLE internships DISABLE ROW LEVEL SECURITY")

    op.drop_index("ix_internship_applications_student", table_name="internship_applications")
    op.drop_table("internship_applications")
    op.drop_index("ix_saved_internships_student", table_name="saved_internships")
    op.drop_table("saved_internships")
    op.drop_index("ix_internships_status", table_name="internships")
    op.drop_index("ix_internships_deadline", table_name="internships")
    op.drop_index("ix_internships_work_mode", table_name="internships")
    op.drop_index("ix_internships_domain", table_name="internships")
    op.drop_table("internships")
    op.drop_table("internship_companies")
