from __future__ import annotations

from ..config import settings
from .base import BaseRetailerConnector
from .swiss_arabian_uae import SwissArabianUAEConnector


def build_connectors() -> dict[str, BaseRetailerConnector]:
    swiss = SwissArabianUAEConnector(
        user_agent=settings.http_user_agent,
        timeout=settings.request_timeout_seconds,
    )
    return {
        swiss.domain: swiss,
    }


def get_connector_for_domain(domain: str) -> BaseRetailerConnector | None:
    clean = domain.strip().lower().removeprefix("www.")
    return build_connectors().get(clean)


def get_swiss_arabian_connector() -> SwissArabianUAEConnector:
    return SwissArabianUAEConnector(
        user_agent=settings.http_user_agent,
        timeout=settings.request_timeout_seconds,
    )
