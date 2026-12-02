"""Validated student internship API contracts."""
from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, Field, field_validator, model_validator


class InternshipCompanyOut(BaseModel):
    name: str
    logo_url: str | None
    website: str | None
    about: str
    location: str | None
    verified: bool


class InternshipOut(BaseModel):
    id: str
    company: InternshipCompanyOut
    title: str
    description: str
    responsibilities: list[str]
    requirements: list[str]
    skills: list[str]
    domain: str
    work_mode: Literal["remote", "onsite", "hybrid"]
    internship_type: Literal["full_time", "part_time"]
    experience_level: Literal["beginner", "intermediate"]
    location: str
    duration_months: int
    stipend_min: Decimal | None
    stipend_max: Decimal | None
    is_paid: bool
    openings: int
    deadline: datetime | None
    posted_at: datetime
    eligibility: dict
    screening_questions: list[dict]
    perks: list[str]
    selection_process: list[str]
    match_score: int = 0
    matched_skills: list[str] = Field(default_factory=list)
    missing_skills: list[str] = Field(default_factory=list)
    is_saved: bool = False


class InternshipPageOut(BaseModel):
    items: list[InternshipOut]
    total: int
    page: int
    page_size: int


class InternshipApplicationIn(BaseModel):
    resume_id: str | None = None
    cover_note: str | None = Field(default=None, max_length=5000)
    answers: dict[str, str] = Field(default_factory=dict, max_length=50)

    @field_validator("cover_note")
    @classmethod
    def trim_cover_note(cls, value: str | None) -> str | None:
        normalized = value.strip() if value else None
        return normalized or None


class InternshipApplicationOut(BaseModel):
    id: str
    internship: InternshipOut
    status: Literal[
        "applied", "under_review", "shortlisted", "interview_scheduled",
        "offered", "rejected", "withdrawn",
    ]
    applied_at: datetime
    updated_at: datetime
    status_history: list[dict]


class InternshipManagementIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    description: str = Field(min_length=1, max_length=20000)
    responsibilities: list[str] = Field(default_factory=list, max_length=30)
    requirements: list[str] = Field(default_factory=list, max_length=30)
    skills: list[str] = Field(default_factory=list, max_length=50)
    domain: str = Field(min_length=1, max_length=80)
    work_mode: Literal["remote", "onsite", "hybrid"]
    internship_type: Literal["full_time", "part_time"]
    experience_level: Literal["beginner", "intermediate"] = "beginner"
    location: str = Field(min_length=1, max_length=200)
    duration_months: int = Field(ge=1, le=24)
    stipend_min: Decimal | None = Field(default=None, ge=0, le=9999999999)
    stipend_max: Decimal | None = Field(default=None, ge=0, le=9999999999)
    is_paid: bool
    openings: int = Field(default=1, ge=1, le=10000)
    deadline: datetime | None = None
    eligibility: dict = Field(default_factory=dict)
    screening_questions: list[dict] = Field(default_factory=list, max_length=30)
    perks: list[str] = Field(default_factory=list, max_length=30)
    selection_process: list[str] = Field(default_factory=list, max_length=10)

    @field_validator("title", "description", "domain", "location")
    @classmethod
    def trim_required_text(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("This field cannot be blank.")
        return normalized

    @field_validator("responsibilities", "requirements", "skills", "perks", "selection_process")
    @classmethod
    def trim_items(cls, values: list[str]) -> list[str]:
        normalized = [value.strip() for value in values]
        if any(not value for value in normalized):
            raise ValueError("List values cannot be blank.")
        return normalized

    @field_validator("deadline")
    @classmethod
    def require_timezone_for_deadline(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.utcoffset() is None:
            raise ValueError("Deadline must include a timezone.")
        return value

    @model_validator(mode="after")
    def validate_stipend_pair(self) -> InternshipManagementIn:
        if (self.stipend_min is None) != (self.stipend_max is None):
            raise ValueError("Enter both stipend bounds or leave both blank.")
        if (
            self.stipend_min is not None
            and self.stipend_max is not None
            and self.stipend_min > self.stipend_max
        ):
            raise ValueError("Minimum stipend cannot exceed maximum stipend.")
        if self.is_paid and self.stipend_min is None:
            raise ValueError("Paid internships require stipend bounds.")
        if not self.is_paid and self.stipend_min is not None:
            raise ValueError("Unpaid internships cannot include stipend bounds.")
        return self


class InternshipManagementOut(InternshipOut):
    status: Literal["draft", "pending", "active", "closed"]


class InternshipApplicationStatusIn(BaseModel):
    status: Literal["under_review", "shortlisted", "interview_scheduled", "offered", "rejected"]


class RecruiterApplicationOut(BaseModel):
    id: str
    internship_title: str
    student_name: str | None
    student_email: str | None
    student_phone: str | None
    resume_id: str | None
    cover_note: str | None
    answers: dict[str, str]
    status: str
    applied_at: datetime
    status_history: list[dict]
