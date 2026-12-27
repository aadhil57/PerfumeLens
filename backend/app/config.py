from __future__ import annotations

import os
from dataclasses import dataclass, field
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BACKEND_DIR / ".env")


def _split_csv(value: str, default: list[str]) -> list[str]:
    if not value.strip():
        return default
    return [item.strip() for item in value.split(",") if item.strip()]


@dataclass(frozen=True)
class Settings:
    app_name: str = "PerfumeLens API"
    app_version: str = "0.2.0"
    api_prefix: str = "/api/v1"
    app_env: str = field(default_factory=lambda: os.getenv("APP_ENV", "development"))
    secret_key: str = field(
        default_factory=lambda: os.getenv(
            "SECRET_KEY", "dev-only-change-before-production-perfumelens-secret"
        )
    )
    database_url: str = field(
        default_factory=lambda: os.getenv(
            "DATABASE_URL", f"sqlite:///{(BACKEND_DIR / 'perfumelens.db').as_posix()}"
        )
    )
    cors_origins: list[str] = field(
        default_factory=lambda: _split_csv(
            os.getenv("CORS_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"),
            ["http://localhost:5173", "http://127.0.0.1:5173"],
        )
    )
    base_currency: str = field(default_factory=lambda: os.getenv("BASE_CURRENCY", "AED").upper())
    http_user_agent: str = field(
        default_factory=lambda: os.getenv(
            "HTTP_USER_AGENT",
            "PerfumeLens/0.2 (Authorized price comparison monitor; respects robots.txt)",
        )
    )
    vision_ai_provider: str = field(default_factory=lambda: os.getenv("VISION_AI_PROVIDER", "gemini"))
    gemini_api_key: str = field(default_factory=lambda: os.getenv("GEMINI_API_KEY", "").strip())
    gemini_model: str = field(default_factory=lambda: os.getenv("GEMINI_MODEL", "gemini-2.5-flash").strip())
    openai_api_key: str = field(default_factory=lambda: os.getenv("OPENAI_API_KEY", "").strip())
    email_provider: str = field(default_factory=lambda: os.getenv("EMAIL_PROVIDER", "smtp"))
    smtp_host: str = field(default_factory=lambda: os.getenv("SMTP_HOST", ""))
    swiss_arabian_base_url: str = "https://uae.swissarabian.com"
    swiss_arabian_test_url: str = (
        "https://uae.swissarabian.com/collections/concentrated-perfume-oils/products/layali-rubis"
    )
    auto_sync_on_startup: bool = field(
        default_factory=lambda: os.getenv("AUTO_SYNC_ON_STARTUP", "false").lower() == "true"
    )
    request_timeout_seconds: float = 20.0


settings = Settings()
