from __future__ import annotations

import base64
import hashlib
import hmac
import ipaddress
import json
import secrets
import time
from urllib.parse import urlparse

from .config import settings


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    derived = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 260_000)
    return f"pbkdf2_sha256${base64.b64encode(salt).decode()}${base64.b64encode(derived).decode()}"


def verify_password(password: str, stored_hash: str) -> bool:
    try:
        scheme, salt_b64, digest_b64 = stored_hash.split("$", 2)
        if scheme != "pbkdf2_sha256":
            return False
        salt = base64.b64decode(salt_b64)
        expected = base64.b64decode(digest_b64)
        candidate = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 260_000)
        return hmac.compare_digest(candidate, expected)
    except Exception:
        return False


def _b64url_encode(raw: bytes) -> str:
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def _b64url_decode(data: str) -> bytes:
    padding = "=" * (-len(data) % 4)
    return base64.urlsafe_b64decode(data + padding)


def create_access_token(subject: str, email: str, expires_in_seconds: int = 86_400) -> str:
    header = _b64url_encode(json.dumps({"alg": "HS256", "typ": "JWT"}).encode("utf-8"))
    payload = _b64url_encode(
        json.dumps(
            {
                "sub": subject,
                "email": email,
                "iat": int(time.time()),
                "exp": int(time.time()) + expires_in_seconds,
            }
        ).encode("utf-8")
    )
    signing_input = f"{header}.{payload}".encode("ascii")
    sig = hmac.new(settings.secret_key.encode("utf-8"), signing_input, hashlib.sha256).digest()
    return f"{header}.{payload}.{_b64url_encode(sig)}"


def decode_access_token(token: str) -> dict[str, object] | None:
    try:
        header_b64, payload_b64, sig_b64 = token.split(".")
        signing_input = f"{header_b64}.{payload_b64}".encode("ascii")
        expected_sig = hmac.new(
            settings.secret_key.encode("utf-8"), signing_input, hashlib.sha256
        ).digest()
        if not hmac.compare_digest(_b64url_encode(expected_sig), sig_b64):
            return None
        payload = json.loads(_b64url_decode(payload_b64).decode("utf-8"))
        if int(payload.get("exp", 0)) < int(time.time()):
            return None
        return payload
    except Exception:
        return None


def validate_public_store_url(raw_url: str) -> tuple[bool, str, str, str | None]:
    """Validate a user-submitted shopping website URL and block unsafe/SSRF hosts.

    Returns: (is_valid, normalized_url, domain, error_message)
    """
    trimmed = raw_url.strip()
    if not trimmed:
        return False, "", "", "URL cannot be empty."

    with_scheme = trimmed if trimmed.lower().startswith(("http://", "https://")) else f"https://{trimmed}"
    parsed = urlparse(with_scheme)

    if parsed.scheme not in ("https", "http"):
        return False, "", "", "Only HTTP or HTTPS shopping website URLs are permitted."

    if parsed.username or parsed.password:
        return False, "", "", "Embedded URL credentials are not permitted."

    hostname = (parsed.hostname or "").lower().strip(".")
    if not hostname or "." not in hostname:
        return False, "", "", "Enter a valid public domain name (e.g. https://store.example.com)."

    if hostname in {"localhost", "localhost.localdomain"} or hostname.endswith(".local"):
        return False, "", "", "Local or internal hostnames are blocked for security."

    # Block raw IP addresses targeting private/loopback/link-local ranges
    try:
        ip = ipaddress.ip_address(hostname)
        if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved or ip.is_multicast:
            return False, "", "", "Private or reserved IP addresses are not permitted."
    except ValueError:
        pass  # Standard DNS hostname

    clean_domain = hostname[4:] if hostname.startswith("www.") else hostname
    scheme = "https" if parsed.scheme == "http" else parsed.scheme
    path = parsed.path.rstrip("/")
    normalized = f"{scheme}://{hostname}{path}"
    return True, normalized, clean_domain, None
