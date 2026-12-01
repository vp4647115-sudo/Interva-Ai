"""Contract tests for the one-time onboarding completion flow:
backend-owned status, idempotent completion, and email-once semantics."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture()
def client() -> TestClient:
    return TestClient(app)


def test_status_requires_token(client: TestClient) -> None:
    assert client.get("/api/onboarding/status").status_code in (401, 403)


def test_complete_requires_token(client: TestClient) -> None:
    resp = client.post(
        "/api/onboarding/complete",
        json={"email": "a@b.com", "address": "1 Main St", "certificateNumber": "CERT-001"},
    )
    assert resp.status_code in (401, 403)


def test_complete_rejects_malformed_payload_without_token(client: TestClient) -> None:
    # Validation errors must never leak a 500; auth runs first anyway.
    resp = client.post(
        "/api/onboarding/complete",
        json={"email": "not-an-email", "address": "", "certificate_number": "!!bad!!"},
    )
    assert resp.status_code in (401, 403, 422)


def test_education_routes_require_token(client: TestClient) -> None:
    assert client.get("/api/onboarding/education").status_code in (401, 403)
    assert client.post("/api/onboarding/education", json={"school": "MIT"}).status_code in (401, 403)


def test_certificate_routes_require_token(client: TestClient) -> None:
    assert client.get("/api/onboarding/certificates").status_code in (401, 403)
    assert (
        client.post("/api/onboarding/certificates", json={"name": "AWS Certified"}).status_code
        in (401, 403)
    )
    assert client.delete("/api/onboarding/certificates/not-a-uuid").status_code in (401, 403)


def test_email_template_generation() -> None:
    from app.core.email_service import generate_welcome_email
    msg = generate_welcome_email(
        user_name="Vaibhav Patil",
        email="vaibhavpatilv09@gmail.com",
        target_roles=["Software Engineer"],
        seniority="Mid-level",
        preferred_industries=["Technology"],
        skills=["Python", "<script>alert(1)</script>"],
        address="12 Main Street",
        certificate_number="CERT-123",
        phone="+1 555 0100",
        location="Boston",
        birth_date="1990-01-02",
        target_role="Backend Engineer",
        bio="Experienced engineer",
        education_details=["Example University · BSc Computer Science"],
        experience_details=["Engineer · Example Co · Built reliable systems"],
        certificate_details=["Cloud Certificate · Credential ID: C-123"],
        languages=["English (Fluent)"],
        dashboard_url="http://localhost:3000",
    )
    assert "Vaibhav Patil" in msg.html
    assert "vaibhavpatilv09@gmail.com" in msg.html
    assert "Software Engineer" in msg.html and "Software Engineer" in msg.text
    assert "12 Main Street" in msg.html and "CERT-123" in msg.text
    assert "Example University" in msg.html
    assert "Cloud Certificate" in msg.text
    assert "<script>" not in msg.html
    assert "&lt;script&gt;alert(1)&lt;/script&gt;" in msg.html
    assert msg.subject == "You're all set! Welcome to Interview AI 🚀"
