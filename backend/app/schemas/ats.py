"""ATS job posting request and response contracts."""
from __future__ import annotations

from datetime import datetime
from decimal import Decimal
from typing import Annotated, Literal

from pydantic import BaseModel, Field, field_validator, model_validator

EmploymentType = Literal["full_time", "part_time", "contract", "temporary", "internship"]
ApplicationQuestionType = Literal["short_text", "long_text", "yes_no", "single_choice"]
JobListItem = Annotated[str, Field(min_length=1, max_length=500)]


class ApplicationQuestion(BaseModel):
    prompt: str = Field(min_length=1, max_length=500)
    question_type: ApplicationQuestionType
    required: bool = True
    options: list[JobListItem] = Field(default_factory=list, max_length=20)

    @field_validator("prompt")
    @classmethod
    def trim_prompt(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("Question prompt cannot be blank.")
        return normalized

    @model_validator(mode="after")
    def validate_options(self) -> ApplicationQuestion:
        if self.question_type == "single_choice":
            if len(self.options) < 2:
                raise ValueError("Single-choice questions require at least two options.")
        elif self.options:
            raise ValueError("Options are only supported for single-choice questions.")
        if any(not option.strip() for option in self.options):
            raise ValueError("Question options cannot be blank.")
        return self


class JobFields(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    department: str | None = Field(default=None, max_length=120)
    description: str = Field(min_length=1, max_length=30000)
    responsibilities: list[JobListItem] = Field(default_factory=list, max_length=50)
    required_skills: list[JobListItem] = Field(default_factory=list, max_length=100)
    preferred_skills: list[JobListItem] = Field(default_factory=list, max_length=100)
    experience: str | None = Field(default=None, max_length=200)
    education: str | None = Field(default=None, max_length=300)
    employment_type: EmploymentType
    location: str = Field(min_length=1, max_length=200)
    salary_min: Decimal | None = Field(default=None, ge=0, le=9999999999)
    salary_max: Decimal | None = Field(default=None, ge=0, le=9999999999)
    salary_currency: str | None = Field(default=None, min_length=3, max_length=3, pattern="^[A-Za-z]{3}$")
    application_deadline: datetime | None = None
    openings: int = Field(default=1, ge=1, le=10000)
    interview_requirements: list[JobListItem] = Field(default_factory=list, max_length=30)
    application_questions: list[ApplicationQuestion] = Field(default_factory=list, max_length=50)
    required_documents: list[JobListItem] = Field(default_factory=list, max_length=30)

    @field_validator("title", "description", "location")
    @classmethod
    def trim_required_text(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("This field cannot be blank.")
        return normalized

    @field_validator("responsibilities", "required_skills", "preferred_skills", "interview_requirements", "required_documents")
    @classmethod
    def trim_list_items(cls, values: list[str]) -> list[str]:
        normalized = [value.strip() for value in values]
        if any(not value for value in normalized):
            raise ValueError("List items cannot be blank.")
        return normalized

    @field_validator("salary_currency")
    @classmethod
    def normalize_currency(cls, value: str | None) -> str | None:
        return value.upper() if value else None

    @model_validator(mode="after")
    def validate_salary_range(self) -> JobFields:
        if self.salary_min is not None and self.salary_max is not None and self.salary_min > self.salary_max:
            raise ValueError("Minimum salary cannot exceed maximum salary.")
        if (self.salary_min is None) != (self.salary_max is None):
            raise ValueError("Enter both salary bounds or leave both blank.")
        if self.salary_currency and self.salary_min is None:
            raise ValueError("A salary currency requires a salary range.")
        if self.salary_min is not None and self.salary_currency is None:
            raise ValueError("Enter a currency with the salary range.")
        return self

    @field_validator("application_deadline")
    @classmethod
    def require_timezone_for_deadline(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.utcoffset() is None:
            raise ValueError("Application deadline must include a timezone.")
        return value


class JobCreate(JobFields):
    pass


class JobUpdate(JobFields):
    pass


class JobOut(JobFields):
    id: str
    organization_id: str
    company_name: str
    status: Literal["draft", "published", "closed", "archived"]
    published_at: datetime | None = None
    created_at: datetime
    updated_at: datetime


class PublicJobOut(JobFields):
    id: str
    company_name: str
    company_website: str
    published_at: datetime


class GenerateJobDescriptionIn(BaseModel):
    title: str = Field(min_length=1, max_length=200)
    department: str | None = Field(default=None, max_length=120)
    responsibilities: list[JobListItem] = Field(default_factory=list, max_length=50)
    required_skills: list[JobListItem] = Field(default_factory=list, max_length=100)
    preferred_skills: list[JobListItem] = Field(default_factory=list, max_length=100)
    experience: str | None = Field(default=None, max_length=200)
    education: str | None = Field(default=None, max_length=300)
    employment_type: EmploymentType
    location: str = Field(min_length=1, max_length=200)

    @field_validator("title", "location")
    @classmethod
    def trim_required_text(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized:
            raise ValueError("This field cannot be blank.")
        return normalized


class GeneratedJobDescription(BaseModel):
    description: str = Field(min_length=1, max_length=30000)
    responsibilities: list[str] = Field(max_length=50)
