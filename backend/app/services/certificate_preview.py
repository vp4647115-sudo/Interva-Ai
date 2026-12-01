"""Safe, metadata-only detection for certificate URLs.

The backend deliberately does not fetch user-supplied URLs. Previews are
rendered by the browser from the validated HTTPS URL, avoiding server-side
request forgery and keeping provider authentication under the provider's control.
"""
from __future__ import annotations

import ipaddress
import re
from urllib.parse import parse_qs, urlsplit, urlunsplit


class InvalidCertificateURL(ValueError):
    """Raised when a certificate URL is not safe to preview."""


_DRIVE_ID = re.compile(r"^[A-Za-z0-9_-]{5,256}$")
_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp"}
_SENSITIVE_QUERY_KEYS = {"apikey", "auth", "authorization", "key"}


def detect_certificate_url(value: str) -> dict[str, str | None]:
    url = value.strip()
    if not url or len(url) > 500 or any(ord(char) < 32 for char in url):
        raise InvalidCertificateURL("Enter a valid HTTPS certificate URL.")

    try:
        parsed = urlsplit(url)
        hostname = (parsed.hostname or "").rstrip(".").encode("idna").decode("ascii").lower()
        port = parsed.port
    except (UnicodeError, ValueError) as exc:
        raise InvalidCertificateURL("Enter a valid HTTPS certificate URL.") from exc

    if (
        parsed.scheme.lower() != "https"
        or not hostname
        or parsed.username is not None
        or parsed.password is not None
        or (port is not None and port != 443)
        or hostname == "localhost"
        or hostname.endswith((".localhost", ".local", ".internal", ".test"))
    ):
        raise InvalidCertificateURL("Only public HTTPS certificate URLs are supported.")

    try:
        address = ipaddress.ip_address(hostname)
    except ValueError:
        address = None
    if address is not None and not address.is_global:
        raise InvalidCertificateURL("Private and non-public IP addresses cannot be previewed.")
    if address is None and "." not in hostname:
        raise InvalidCertificateURL("Only public, fully qualified HTTPS URLs are supported.")
    sensitive_query = any(
        re.sub(r"[^a-z]", "", key.lower()) in _SENSITIVE_QUERY_KEYS
        or any(
            marker in key.lower()
            for marker in ("token", "signature", "secret", "password", "credential")
        )
        for key in parse_qs(parsed.query)
    )
    if sensitive_query:
        raise InvalidCertificateURL(
            "URLs containing access tokens or secret query parameters cannot be shared."
        )

    url_host = f"[{hostname}]" if isinstance(address, ipaddress.IPv6Address) else hostname
    canonical_url = urlunsplit(("https", url_host, parsed.path or "/", parsed.query, ""))
    host = hostname[4:] if hostname.startswith("www.") else hostname
    path = parsed.path.lower()
    extension = path.rsplit("/", 1)[-1]
    suffix = f".{extension.rsplit('.', 1)[-1]}" if "." in extension else ""

    result: dict[str, str | None] = {
        "source_url": canonical_url,
        "certificate_type": "webpage",
        "provider": None,
        "preview_mode": "link",
        "preview_url": None,
    }

    if host == "drive.google.com":
        drive_id: str | None = None
        segments = [segment for segment in parsed.path.split("/") if segment]
        if len(segments) >= 3 and segments[0] == "file" and segments[1] == "d":
            drive_id = segments[2]
        if not drive_id:
            drive_id = parse_qs(parsed.query).get("id", [None])[0]
        result.update(
            certificate_type="google_drive",
            provider="Google Drive",
            preview_mode="link",
        )
        if drive_id and _DRIVE_ID.fullmatch(drive_id):
            result["preview_url"] = f"https://drive.google.com/file/d/{drive_id}/preview"
            result["preview_mode"] = "provider_preview"
    elif host == "credly.com" or host.endswith(".credly.com"):
        result.update(certificate_type="credly", provider="Credly")
    elif host == "linkedin.com" or host.endswith(".linkedin.com"):
        result.update(certificate_type="linkedin", provider="LinkedIn")
    elif suffix == ".pdf":
        result.update(
            certificate_type="pdf",
            provider="Direct file",
            preview_mode="pdf",
            preview_url=canonical_url,
        )
    elif suffix in _IMAGE_EXTENSIONS:
        result.update(
            certificate_type="image",
            provider="Direct file",
            preview_mode="image",
            preview_url=canonical_url,
        )

    return result
