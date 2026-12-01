"""Contract tests for auth routes (Phase 5 seed — AI structured-output and
auth contracts are tested before UI work proceeds)."""
from __future__ import annotations

import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture()
def client() -> TestClient:
    return TestClient(app)


def test_health(client: TestClient) -> None:
    resp = client.get("/health")
    assert resp.status_code == 200
    assert resp.json() == {"status": "ok"}


def test_root_endpoint(client: TestClient) -> None:
    resp = client.get("/")
    assert resp.status_code == 200
    assert resp.json()["status"] == "ok"


def test_me_requires_token(client: TestClient) -> None:
    assert client.get("/api/auth/me").status_code in (401, 403)


def test_sync_requires_token(client: TestClient) -> None:
    assert client.post("/api/auth/sync").status_code in (401, 403)


def test_delete_account_requires_token(client: TestClient) -> None:
    assert client.delete("/api/auth/account").status_code in (401, 403)


def test_preflight_allows_production_origin(client: TestClient) -> None:
    response = client.options(
        "/api/auth/sync",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert response.status_code == 200
    assert response.headers["access-control-allow-origin"] == "http://localhost:3000"
    assert "POST" in response.headers["access-control-allow-methods"]
    assert "authorization" in response.headers["access-control-allow-headers"].lower()
    assert response.headers["access-control-allow-credentials"] == "true"
    assert response.headers.get("access-control-allow-origin") == "http://localhost:3000"


def test_error_response_includes_cors_and_rejects_other_origins(client: TestClient) -> None:
    allowed = client.get("/api/auth/me", headers={"Origin": "http://localhost:3000"})
    assert allowed.status_code in (401, 403)
    assert allowed.headers["access-control-allow-origin"] == "http://localhost:3000"

    blocked = client.get("/api/auth/me", headers={"Origin": "https://evil.example.com"})
    assert blocked.status_code in (401, 403)
    assert "access-control-allow-origin" not in blocked.headers


def test_cors_allows_intervai_production_origin(client: TestClient) -> None:
    preflight = client.options(
        "/api/auth/me",
        headers={
            "Origin": "https://intervai.vpnpro.in",
            "Access-Control-Request-Method": "GET",
            "Access-Control-Request-Headers": "authorization,content-type",
        },
    )
    assert preflight.status_code == 200
    assert preflight.headers["access-control-allow-origin"] == "https://intervai.vpnpro.in"
    assert preflight.headers["access-control-allow-credentials"] == "true"

    get_resp = client.get(
        "/api/auth/me",
        headers={"Origin": "https://intervai.vpnpro.in"},
    )
    assert get_resp.status_code in (401, 403)
    assert get_resp.headers["access-control-allow-origin"] == "https://intervai.vpnpro.in"


def test_me_returns_401_on_db_error(client: TestClient) -> None:
    from sqlalchemy.exc import OperationalError
    from app.core.dependencies import get_current_user
    from app.db.session import get_db

    async def _fake_user():
        return {
            "id": "uid-db-err",
            "email": "user@example.com",
            "email_verified": True,
            "claims": {"uid": "uid-db-err", "email": "user@example.com", "name": "Test User"},
        }

    class _BrokenSession:
        async def scalar(self, *args, **kwargs):
            raise OperationalError("SELECT 1", {}, Exception("relation candidate_profiles does not exist"))

    async def _fake_db():
        yield _BrokenSession()

    app.dependency_overrides[get_current_user] = _fake_user
    app.dependency_overrides[get_db] = _fake_db
    try:
        resp = client.get("/api/auth/me")
        assert resp.status_code == 401
    finally:
        app.dependency_overrides.clear()


def test_me_auto_creates_candidate_profile(client: TestClient) -> None:
    from app.core.dependencies import get_current_user
    from app.db.session import get_db
    from app.models.profile import CandidateProfile

    created_profiles: list[CandidateProfile] = []

    async def _fake_user():
        return {
            "id": "uid-new-123",
            "email": "new@example.com",
            "email_verified": True,
            "claims": {"uid": "uid-new-123", "email": "new@example.com", "name": "New Candidate"},
        }

    class _FakeSession:
        def __init__(self) -> None:
            self.added: list[CandidateProfile] = []

        def get_bind(self):
            from types import SimpleNamespace

            return SimpleNamespace(dialect=SimpleNamespace(name="sqlite"))

        async def scalar(self, statement, *args, **kwargs):
            if "candidate_profiles" not in str(statement):
                return None
            return created_profiles[0] if created_profiles else None

        def add(self, obj: CandidateProfile) -> None:
            self.added.append(obj)

        async def commit(self) -> None:
            created_profiles.extend(self.added)
            self.added.clear()

        async def rollback(self) -> None:
            self.added.clear()

    async def _fake_db():
        yield _FakeSession()

    app.dependency_overrides[get_current_user] = _fake_user
    app.dependency_overrides[get_db] = _fake_db
    try:
        resp = client.get("/api/auth/me")
        assert resp.status_code == 200
        body = resp.json()
        assert body["id"] == "uid-new-123"
        assert body["email"] == "new@example.com"
        assert body["full_name"] == "New Candidate"
        assert len(created_profiles) == 1
        assert created_profiles[0].supabase_user_id == "uid-new-123"
    finally:
        app.dependency_overrides.clear()
