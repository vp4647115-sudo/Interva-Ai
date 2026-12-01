from __future__ import annotations

from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.ai import resume_analyzer
from app.ai.gemini_client import GeminiError, GeminiQuotaError
from app.api import resume_analysis


@pytest.mark.asyncio
async def test_resume_analysis_does_not_return_a_score_when_gemini_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    calls = 0

    async def fake_analyze_document(*args: object, **kwargs: object) -> dict[str, object]:
        nonlocal calls
        calls += 1
        if calls == 1:
            return {"personalInfo": {"fullName": "Test Candidate"}}
        raise GeminiQuotaError("quota exhausted")

    monkeypatch.setattr(resume_analyzer, "analyze_document", fake_analyze_document)
    monkeypatch.setattr(resume_analyzer, "_load_system_rules", lambda: "")

    with pytest.raises(GeminiQuotaError, match="quota exhausted"):
        await resume_analyzer.extract_and_analyze(b"%PDF-1.7\n", "application/pdf")


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("failure", "expected_status"),
    [
        (GeminiQuotaError("quota exhausted"), 503),
        (GeminiError("provider unavailable"), 502),
    ],
)
async def test_resume_improvement_reports_ai_failure(
    monkeypatch: pytest.MonkeyPatch,
    failure: GeminiError,
    expected_status: int,
) -> None:
    async def fake_generate_structured(*args: object, **kwargs: object) -> dict[str, object]:
        raise failure

    monkeypatch.setattr(resume_analysis, "get_settings", lambda: SimpleNamespace(gemini_api_key="configured"))
    monkeypatch.setattr(resume_analysis, "generate_structured", fake_generate_structured)
    monkeypatch.setattr(resume_analysis, "_load_system_rules", lambda: "")

    with pytest.raises(HTTPException) as exc_info:
        await resume_analysis.improve_section(
            resume_analysis.ImproveRequest(section="Summary", content="Original content"),
            user={"id": "test-user"},
        )

    assert exc_info.value.status_code == expected_status
