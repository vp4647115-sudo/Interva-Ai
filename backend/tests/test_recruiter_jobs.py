from __future__ import annotations

from datetime import datetime, timedelta, timezone
from uuid import UUID

import pytest
import pytest_asyncio
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.pool import StaticPool

from app.api.recruiter_jobs import (
    archive_recruiter_job,
    close_recruiter_job,
    create_recruiter_job,
    duplicate_recruiter_job,
    get_recruiter_job,
    get_public_job,
    list_public_jobs,
    publish_recruiter_job,
    update_recruiter_job,
)
from app.db.session import Base
from app.models.account import Organization, OrganizationMember, RecruiterProfile
from app.schemas.ats import JobCreate
from app.main import app


@pytest_asyncio.fixture
async def db_session():
    engine = create_async_engine(
        "sqlite+aiosqlite://",
        connect_args={"check_same_thread": False},
        poolclass=StaticPool,
    )
    async with engine.begin() as connection:
        await connection.run_sync(Base.metadata.create_all)
    session_factory = async_sessionmaker(engine, expire_on_commit=False)
    async with session_factory() as session:
        yield session
    await engine.dispose()


def _job_payload() -> JobCreate:
    return JobCreate(
        title="Backend Engineer",
        department="Engineering",
        description="Build and maintain backend services.",
        responsibilities=["Design APIs", "Review code"],
        required_skills=["Python", "PostgreSQL"],
        preferred_skills=["FastAPI"],
        experience="3+ years",
        education="Bachelor's degree or equivalent experience",
        employment_type="full_time",
        location="Remote",
        salary_min=80000,
        salary_max=120000,
        salary_currency="usd",
        application_deadline=datetime.now(timezone.utc) + timedelta(days=14),
        openings=2,
        interview_requirements=["Technical interview"],
        application_questions=[
            {
                "prompt": "Are you authorized to work in this location?",
                "question_type": "yes_no",
                "required": True,
            }
        ],
        required_documents=["Resume"],
    )


async def _create_recruiter(session, user_id: str, verification_status: str) -> Organization:
    organization = Organization(
        name=f"Company {user_id}",
        website="https://example.com",
        email_domain="example.com",
        location="Remote",
        industry="Technology",
        size="11-50",
        created_by=user_id,
        verification_status=verification_status,
    )
    session.add(organization)
    await session.flush()
    session.add(
        OrganizationMember(
            organization_id=organization.id,
            user_id=user_id,
            organization_role="owner",
            status="active",
        )
    )
    session.add(
        RecruiterProfile(
            user_id=user_id,
            organization_id=organization.id,
            full_name="Test Recruiter",
            official_email="recruiter@example.com",
            mobile_number="+14155550123",
            mobile_verified=True,
            job_title="Recruiter",
        )
    )
    await session.commit()
    return organization


@pytest.mark.asyncio
async def test_job_lifecycle_and_organization_isolation(db_session) -> None:
    user_a = {"id": "recruiter-a"}
    user_b = {"id": "recruiter-b"}
    organization_a = await _create_recruiter(db_session, user_a["id"], "pending_review")
    await _create_recruiter(db_session, user_b["id"], "domain_verified")

    draft = await create_recruiter_job(_job_payload(), user_a, db_session)
    assert draft.status == "draft"
    assert draft.company_name == organization_a.name
    assert draft.application_questions[0].prompt == "Are you authorized to work in this location?"

    with pytest.raises(HTTPException) as pending_publish:
        await publish_recruiter_job(UUID(draft.id), user_a, db_session)
    assert pending_publish.value.status_code == 403

    with pytest.raises(HTTPException) as cross_org_read:
        await get_recruiter_job(UUID(draft.id), user_b, db_session)
    assert cross_org_read.value.status_code == 404

    organization_a.verification_status = "domain_verified"
    published = await publish_recruiter_job(UUID(draft.id), user_a, db_session)
    assert published.status == "published"
    public_list = await list_public_jobs(db_session)
    assert [job.id for job in public_list] == [draft.id]
    assert public_list[0].company_name == organization_a.name
    assert (await get_public_job(UUID(draft.id), db_session)).id == draft.id

    with pytest.raises(HTTPException) as edit_published:
        await update_recruiter_job(
            UUID(draft.id),
            _job_payload(),
            user_a,
            db_session,
        )
    assert edit_published.value.status_code == 409

    closed = await close_recruiter_job(UUID(draft.id), user_a, db_session)
    assert closed.status == "closed"
    assert await list_public_jobs(db_session) == []
    with pytest.raises(HTTPException) as closed_job_hidden:
        await get_public_job(UUID(draft.id), db_session)
    assert closed_job_hidden.value.status_code == 404

    duplicate = await duplicate_recruiter_job(
        UUID(draft.id),
        user_a,
        db_session,
    )
    assert duplicate.status == "draft"
    assert duplicate.id != draft.id
    assert duplicate.title == draft.title

    archived = await archive_recruiter_job(
        UUID(draft.id),
        user_a,
        db_session,
    )
    assert archived.status == "archived"


def test_job_contract_rejects_invalid_salary_and_blank_content() -> None:
    payload = _job_payload().model_dump()
    payload["salary_min"] = 130000
    with pytest.raises(ValueError, match="Minimum salary"):
        JobCreate.model_validate(payload)

    payload["title"] = "   "
    with pytest.raises(ValueError, match="cannot be blank"):
        JobCreate.model_validate(payload)

    payload = _job_payload().model_dump()
    payload["application_deadline"] = "2030-01-01T00:00:00"
    with pytest.raises(ValueError, match="timezone"):
        JobCreate.model_validate(payload)


def test_recruiter_job_management_requires_authentication() -> None:
    with TestClient(app) as client:
        response = client.get("/api/recruiter/jobs")
    assert response.status_code in {401, 403}
