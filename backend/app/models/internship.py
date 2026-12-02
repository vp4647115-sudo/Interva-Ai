"""Student internship listings, saved listings, and applications."""
from __future__ import annotations

import uuid
from datetime import datetime
from decimal import Decimal

from sqlalchemy import (
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    JSON,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column

from ..db.session import Base


def _uuid() -> uuid.UUID:
    return uuid.uuid4()


class InternshipCompany(Base):
    __tablename__ = "internship_companies"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    organization_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("organizations.id", ondelete="SET NULL"),
        unique=True,
        nullable=True,
    )
    name: Mapped[str] = mapped_column(String(200), nullable=False)
    logo_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    website: Mapped[str | None] = mapped_column(String(500), nullable=True)
    about: Mapped[str] = mapped_column(Text, nullable=False, default="")
    location: Mapped[str | None] = mapped_column(String(200), nullable=True)
    verified: Mapped[bool] = mapped_column(default=False, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class Internship(Base):
    __tablename__ = "internships"
    __table_args__ = (
        CheckConstraint(
            "status IN ('draft', 'pending', 'active', 'closed')",
            name="ck_internships_status",
        ),
        CheckConstraint(
            "work_mode IN ('remote', 'onsite', 'hybrid')",
            name="ck_internships_work_mode",
        ),
        CheckConstraint(
            "internship_type IN ('full_time', 'part_time')",
            name="ck_internships_type",
        ),
        CheckConstraint(
            "duration_months > 0",
            name="ck_internships_duration_positive",
        ),
        CheckConstraint(
            "stipend_min IS NULL OR stipend_max IS NULL OR stipend_min <= stipend_max",
            name="ck_internships_stipend_range",
        ),
        Index("ix_internships_domain", "domain"),
        Index("ix_internships_work_mode", "work_mode"),
        Index("ix_internships_deadline", "deadline"),
        Index("ix_internships_status", "status"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    company_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("internship_companies.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    responsibilities: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    requirements: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    skills: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    domain: Mapped[str] = mapped_column(String(80), nullable=False)
    work_mode: Mapped[str] = mapped_column(String(20), nullable=False)
    internship_type: Mapped[str] = mapped_column(String(20), nullable=False, default="full_time")
    experience_level: Mapped[str] = mapped_column(String(30), nullable=False, default="beginner")
    location: Mapped[str] = mapped_column(String(200), nullable=False)
    duration_months: Mapped[int] = mapped_column(Integer, nullable=False)
    stipend_min: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    stipend_max: Mapped[Decimal | None] = mapped_column(Numeric(12, 2), nullable=True)
    is_paid: Mapped[bool] = mapped_column(default=False, nullable=False)
    openings: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    deadline: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    posted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, server_default=func.now())
    status: Mapped[str] = mapped_column(String(20), nullable=False, default="pending")
    eligibility: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    screening_questions: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)
    perks: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    selection_process: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)


class SavedInternship(Base):
    __tablename__ = "saved_internships"
    __table_args__ = (
        UniqueConstraint("student_id", "internship_id", name="uq_saved_internship_student_listing"),
        Index("ix_saved_internships_student", "student_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    student_id: Mapped[str] = mapped_column(String(64), nullable=False)
    internship_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("internships.id", ondelete="CASCADE"), nullable=False
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


class InternshipApplication(Base):
    __tablename__ = "internship_applications"
    __table_args__ = (
        UniqueConstraint("student_id", "internship_id", name="uq_internship_application_student_listing"),
        CheckConstraint(
            "status IN ('applied', 'under_review', 'shortlisted', 'interview_scheduled', 'offered', 'rejected', 'withdrawn')",
            name="ck_internship_application_status",
        ),
        Index("ix_internship_applications_student", "student_id"),
    )

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=_uuid)
    internship_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True), ForeignKey("internships.id", ondelete="CASCADE"), nullable=False
    )
    company_id: Mapped[uuid.UUID] = mapped_column(
        UUID(as_uuid=True),
        ForeignKey("internship_companies.id", ondelete="CASCADE"),
        nullable=False,
    )
    student_id: Mapped[str] = mapped_column(String(64), nullable=False)
    resume_id: Mapped[uuid.UUID | None] = mapped_column(
        UUID(as_uuid=True), ForeignKey("resumes.id", ondelete="SET NULL"), nullable=True
    )
    cover_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    answers: Mapped[dict] = mapped_column(JSON, nullable=False, default=dict)
    status: Mapped[str] = mapped_column(String(30), nullable=False, default="applied")
    applied_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), server_default=func.now(), onupdate=func.now()
    )
    status_history: Mapped[list[dict]] = mapped_column(JSON, nullable=False, default=list)
