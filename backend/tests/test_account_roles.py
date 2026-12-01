from __future__ import annotations

import pytest
from pydantic import ValidationError

from app.schemas.accounts import AccountRoleIn, RecruiterOnboardingIn


def recruiter_payload() -> dict[str, str]:
    return {
        "full_name": "  Riley Recruiter ",
        "official_email": "Riley@Acme.example",
        "mobile_number": "+14155550123",
        "job_title": "Talent Partner",
        "company_name": "Acme",
        "company_website": "https://www.acme.example",
        "company_email_domain": "acme.example",
        "company_location": "San Francisco",
        "company_industry": "Software",
        "company_size": "11-50",
    }


def test_account_role_input_does_not_allow_admin() -> None:
    with pytest.raises(ValidationError):
        AccountRoleIn(account_role="admin")


def test_recruiter_onboarding_normalizes_verified_contact_data() -> None:
    payload = RecruiterOnboardingIn(**recruiter_payload())

    assert payload.full_name == "Riley Recruiter"
    assert payload.official_email == "riley@acme.example"
    assert payload.company_email_domain == "acme.example"


def test_recruiter_company_website_must_match_email_domain() -> None:
    data = recruiter_payload()
    data["company_website"] = "https://other.example"

    with pytest.raises(ValidationError, match="website and email domain must match"):
        RecruiterOnboardingIn(**data)


def test_recruiter_mobile_number_requires_international_format() -> None:
    data = recruiter_payload()
    data["mobile_number"] = "4155550123"

    with pytest.raises(ValidationError, match="international phone number"):
        RecruiterOnboardingIn(**data)
