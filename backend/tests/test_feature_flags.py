"""Contract tests for the runtime ATS feature gate."""
from __future__ import annotations

from collections.abc import AsyncGenerator
from datetime import datetime, timezone
from typing import cast

import pytest
from fastapi import HTTPException
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import require_ats_enabled, require_mfa_enrolled
from app.db.session import get_db
from app.main import app
from app.models.feature_flag import FeatureFlag, FeatureFlagAudit

TEST_TIME = datetime(2026, 12, 1, tzinfo=timezone.utc)


class FakeSession:
    def __init__(self, flag: FeatureFlag | None) -> None:
        self.flag = flag
        self.added: list[object] = []
        self.commits = 0
        self.last_statement: object | None = None

    async def scalar(self, statement: object) -> FeatureFlag | None:
        self.last_statement = statement
        return self.flag

    def add(self, obj: object) -> None:
        self.added.append(obj)

    async def commit(self) -> None:
        self.commits += 1


def override_dependencies(session: FakeSession) -> None:
    async def fake_db() -> AsyncGenerator[FakeSession, None]:
        yield session

    async def fake_admin() -> dict[str, str]:
        return {"id": "admin-123", "email": "admin@example.com"}

    app.dependency_overrides[get_db] = fake_db
    app.dependency_overrides[require_mfa_enrolled] = fake_admin


@pytest.fixture()
def client() -> TestClient:
    return TestClient(app)


def test_public_flag_reports_disabled_state(client: TestClient) -> None:
    session = FakeSession(FeatureFlag(name="ats", enabled=False, updated_at=TEST_TIME))
    override_dependencies(session)
    try:
        response = client.get("/api/features")
        assert response.status_code == 200
        assert response.json() == {"ats_enabled": False}
    finally:
        app.dependency_overrides.clear()


def test_missing_flag_fails_closed(client: TestClient) -> None:
    session = FakeSession(None)
    override_dependencies(session)
    try:
        response = client.get("/api/features")
        assert response.status_code == 503
    finally:
        app.dependency_overrides.clear()


def test_admin_toggle_is_mfa_protected_and_audited(client: TestClient) -> None:
    session = FakeSession(FeatureFlag(name="ats", enabled=False, updated_at=TEST_TIME))
    override_dependencies(session)
    try:
        response = client.put("/api/admin/feature-flags/ats", json={"enabled": True})
        assert response.status_code == 200
        assert response.json()["enabled"] is True
        assert session.commits == 1
        assert len(session.added) == 1
        audit = session.added[0]
        assert isinstance(audit, FeatureFlagAudit)
        assert audit.old_enabled is False
        assert audit.new_enabled is True
        assert audit.changed_by == "admin-123"
    finally:
        app.dependency_overrides.clear()


def test_admin_toggle_rejects_non_admin(client: TestClient) -> None:
    response = client.put("/api/admin/feature-flags/ats", json={"enabled": True})
    assert response.status_code in (401, 403)


@pytest.mark.asyncio
async def test_ats_dependency_denies_disabled_flag() -> None:
    session = FakeSession(FeatureFlag(name="ats", enabled=False, updated_at=TEST_TIME))
    with pytest.raises(HTTPException) as exc_info:
        await require_ats_enabled(db=cast(AsyncSession, session))
    assert exc_info.value.status_code == 404


@pytest.mark.asyncio
async def test_ats_dependency_fails_closed_when_flag_is_missing() -> None:
    session = FakeSession(None)
    with pytest.raises(HTTPException) as exc_info:
        await require_ats_enabled(db=cast(AsyncSession, session))
    assert exc_info.value.status_code == 503
