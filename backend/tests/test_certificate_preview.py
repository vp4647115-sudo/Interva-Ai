from __future__ import annotations

import pytest

from app.services.certificate_preview import InvalidCertificateURL, detect_certificate_url


@pytest.mark.parametrize(
    ("url", "kind", "mode", "provider"),
    [
        ("https://certs.example.org/aws.pdf", "pdf", "pdf", "Direct file"),
        ("https://cdn.example.org/certificates/award.jpg", "image", "image", "Direct file"),
        ("https://cdn.example.org/certificates/award.png", "image", "image", "Direct file"),
        ("https://cdn.example.org/cert.webp?download=1", "image", "image", "Direct file"),
        (
            "https://drive.google.com/file/d/Abcdef12345/view",
            "google_drive",
            "provider_preview",
            "Google Drive",
        ),
        ("https://www.credly.com/badges/abc/public_url", "credly", "link", "Credly"),
        ("https://www.linkedin.com/learning/certificates/abc", "linkedin", "link", "LinkedIn"),
        ("https://issuer.example.org/verify?id=123", "webpage", "link", None),
    ],
)
def test_certificate_url_detection(url: str, kind: str, mode: str, provider: str | None) -> None:
    result = detect_certificate_url(url)

    assert result["certificate_type"] == kind
    assert result["preview_mode"] == mode
    assert result["provider"] == provider


@pytest.mark.parametrize(
    "url",
    [
        "http://example.org/cert.pdf",
        "https://localhost/cert.pdf",
        "https://service.local/cert.pdf",
        "https://127.0.0.1/cert.pdf",
        "https://169.254.169.254/latest/meta-data/",
        "https://[::1]/cert.pdf",
        "https://user:pass@example.org/cert.pdf",
        "https://issuer.example.org:8443/cert.pdf",
        "https://issuer",
        "https://issuer.example.org/cert.pdf?access_token=secret",
        "https://issuer.example.org/cert.pdf?key=private",
    ],
)
def test_certificate_url_rejects_non_public_or_unsafe_urls(url: str) -> None:
    with pytest.raises(InvalidCertificateURL):
        detect_certificate_url(url)


def test_google_drive_url_with_untrusted_file_identifier_is_not_embedded() -> None:
    result = detect_certificate_url(
        "https://drive.google.com/file/d/%3Cscript%3E/view"
    )

    assert result["certificate_type"] == "google_drive"
    assert result["preview_mode"] == "link"
    assert result["preview_url"] is None
