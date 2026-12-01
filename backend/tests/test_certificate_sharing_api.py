from __future__ import annotations

import asyncio
from collections.abc import Iterator

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.core.dependencies import get_current_user, require_candidate
from app.db.session import get_db
from app.main import app
from app.models.onboarding import Certificate


@pytest.fixture()
def certificate_client(tmp_path) -> Iterator[tuple[TestClient, async_sessionmaker]]:
    engine = create_async_engine(f"sqlite+aiosqlite:///{tmp_path / 'certificates.db'}")

    async def create_schema() -> None:
        async with engine.begin() as connection:
            await connection.run_sync(Certificate.__table__.create)

    asyncio.run(create_schema())
    sessions = async_sessionmaker(engine, expire_on_commit=False)

    async def override_get_db():
        async with sessions() as session:
            yield session

    user = {"id": "candidate-1", "email": "candidate@example.org"}
    app.dependency_overrides[get_db] = override_get_db
    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[require_candidate] = lambda: user

    try:
        with TestClient(app) as client:
            yield client, sessions
    finally:
        app.dependency_overrides.clear()
        asyncio.run(engine.dispose())


def test_certificate_preview_and_explicit_public_share(
    certificate_client: tuple[TestClient, async_sessionmaker],
) -> None:
    client, _ = certificate_client
    preview = client.post(
        "/api/onboarding/certificates/preview",
        json={"url": "https://cdn.example.org/certificates/aws.pdf"},
    )
    assert preview.status_code == 200
    assert preview.json()["certificate_type"] == "pdf"
    assert preview.json()["verification_status"] == "unverified"
    assert preview.json()["preview_url"] == "https://cdn.example.org/certificates/aws.pdf"

    rejected = client.post(
        "/api/onboarding/certificates/preview",
        json={"url": "http://127.0.0.1/private.pdf"},
    )
    assert rejected.status_code == 422
    invalid_dates = client.post(
        "/api/onboarding/certificates",
        json={
            "name": "Invalid dates",
            "issue_date": "2025-02-01",
            "expiration_date": "2025-01-01",
        },
    )
    assert invalid_dates.status_code == 422

    created = client.post(
        "/api/onboarding/certificates",
        json={
            "name": "Cloud Certificate",
            "issuer": "Example Academy",
            "cert_id": "cred-456",
            "link": "https://cdn.example.org/certificates/aws.pdf",
            "issue_date": "2025-01-01",
            "expiration_date": "2028-01-01",
        },
    )
    assert created.status_code == 201
    saved = created.json()
    assert saved["verification_status"] == "unverified"
    assert saved["share_token"] is None

    shared = client.put(
        f"/api/onboarding/certificates/{saved['id']}/share",
        json={"enabled": True},
    )
    assert shared.status_code == 200
    token = shared.json()["share_token"]
    assert isinstance(token, str) and len(token) >= 40

    public = client.get(f"/api/public-certificates/{token}")
    assert public.status_code == 200
    assert public.headers["cache-control"] == "no-store"
    assert public.headers["x-robots-tag"] == "noindex, nofollow"
    assert public.json()["cert_id"] == "cred-456"
    assert public.json()["verification_status"] == "unverified"
    assert "user_id" not in public.json()
    assert "storage_key" not in public.json()

    updated = client.put(
        f"/api/onboarding/certificates/{saved['id']}",
        json={
            "name": "Cloud Certificate",
            "issuer": "Example Academy",
            "link": "https://issuer.example.org/verify/cred-456",
            "issue_date": "2025-01-01",
            "expiration_date": "2028-01-01",
        },
    )
    assert updated.status_code == 200
    assert updated.json()["share_token"] is None
    assert client.get(f"/api/public-certificates/{token}").status_code == 404

    reshared = client.put(
        f"/api/onboarding/certificates/{saved['id']}/share",
        json={"enabled": True},
    )
    assert reshared.status_code == 200
    renewed_token = reshared.json()["share_token"]

    revoked = client.put(
        f"/api/onboarding/certificates/{saved['id']}/share",
        json={"enabled": False},
    )
    assert revoked.status_code == 200
    assert revoked.json()["share_token"] is None
    assert client.get(f"/api/public-certificates/{renewed_token}").status_code == 404


def test_certificate_share_requires_ownership_and_public_url(
    certificate_client: tuple[TestClient, async_sessionmaker],
) -> None:
    client, sessions = certificate_client
    created_without_url = client.post(
        "/api/onboarding/certificates",
        json={"name": "Private certificate"},
    )
    assert created_without_url.status_code == 201
    response = client.put(
        f"/api/onboarding/certificates/{created_without_url.json()['id']}/share",
        json={"enabled": True},
    )
    assert response.status_code == 422

    other_owner = Certificate(
        user_id="candidate-2",
        name="Another user's certificate",
        link="https://issuer.example.org/certificate/123",
    )

    async def add_other_owner() -> str:
        async with sessions() as session:
            session.add(other_owner)
            await session.commit()
            return str(other_owner.id)

    other_id = asyncio.run(add_other_owner())
    forbidden = client.put(
        f"/api/onboarding/certificates/{other_id}/share",
        json={"enabled": True},
    )
    assert forbidden.status_code == 403
