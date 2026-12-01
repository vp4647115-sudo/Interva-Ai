"""Contracts for role selection and recruiter onboarding."""
from __future__ import annotations

from datetime import datetime
from typing import Literal
from urllib.parse import urlsplit

from pydantic import AnyHttpUrl, BaseModel, EmailStr, Field, field_validator, model_validator

AccountRoleName = Literal["candidate", "recruiter"]


class AccountRoleIn(BaseModel):
    account_role: AccountRoleName


class AccountRoleOut(BaseModel):
    account_role: Literal["candidate", "recruiter", "admin"] | None = None
    onboarding_completed: bool = False
    onboarding_completed_at: datetime | None = None
    profile_completion_status: Literal["not_started", "in_progress", "complete"] = "not_started"


class RecruiterOnboardingIn(BaseModel):
    full_name: str = Field(min_length=1, max_length=200)
    official_email: EmailStr
    mobile_number: str = Field(min_length=8, max_length=32)
    job_title: str = Field(min_length=1, max_length=120)
    department: str | None = Field(default=None, max_length=120)
    linkedin_url: AnyHttpUrl | None = None
    work_experience: str | None = Field(default=None, max_length=4000)
    company_name: str = Field(min_length=1, max_length=200)
    company_website: AnyHttpUrl
    company_email_domain: str = Field(min_length=3, max_length=253)
    company_location: str = Field(min_length=1, max_length=200)
    company_industry: str = Field(min_length=1, max_length=120)
    company_size: str = Field(
        pattern=r"^(1-10|11-50|51-200|201-500|501-1000|1001\+)$"
    )
    company_linkedin_url: AnyHttpUrl | None = None
    company_registration_information: str | None = Field(default=None, max_length=2000)

    @field_validator(
        "full_name",
        "job_title",
        "company_name",
        "company_location",
        "company_industry",
        "company_size",
        mode="before",
    )
    @classmethod
    def _trim_required_text(cls, value: str) -> str:
        return value.strip() if isinstance(value, str) else value

    @field_validator("official_email")
    @classmethod
    def _normalize_email(cls, value: str) -> str:
        return value.strip().lower()

    @field_validator("mobile_number")
    @classmethod
    def _validate_mobile_number(cls, value: str) -> str:
        normalized = value.strip()
        if not normalized.startswith("+") or not normalized[1:].isdigit():
            raise ValueError("Use an international phone number, such as +14155550123.")
        if not 8 <= len(normalized[1:]) <= 15:
            raise ValueError("Enter a valid international phone number.")
        return normalized

    @field_validator("company_email_domain")
    @classmethod
    def _normalize_domain(cls, value: str) -> str:
        domain = value.strip().lower().rstrip(".")
        if "@" in domain or "/" in domain or " " in domain:
            raise ValueError("Enter a company email domain, such as company.com.")
        if domain.startswith("www."):
            domain = domain[4:]
        return domain

    @model_validator(mode="after")
    def _website_domain_matches(self) -> RecruiterOnboardingIn:
        website_host = (urlsplit(str(self.company_website)).hostname or "").lower().rstrip(".")
        if website_host.startswith("www."):
            website_host = website_host[4:]
        if website_host != self.company_email_domain:
            raise ValueError("The company website and email domain must match.")
        return self


class RecruiterOnboardingOut(BaseModel):
    user_id: str
    organization_id: str
    full_name: str
    official_email: EmailStr
    mobile_number: str
    mobile_verified: bool
    job_title: str
    department: str | None = None
    linkedin_url: str | None = None
    work_experience: str | None = None
    company_name: str
    company_website: str
    company_email_domain: str
    company_location: str
    company_industry: str
    company_size: str
    company_linkedin_url: str | None = None
    company_registration_information: str | None = None
    company_verification_status: Literal[
        "domain_verified", "admin_verified", "pending_review", "rejected"
    ]
    onboarding_completed: bool
