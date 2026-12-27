from __future__ import annotations

from abc import ABC, abstractmethod
from dataclasses import dataclass, field
from datetime import datetime
from urllib.robotparser import RobotFileParser

import httpx


@dataclass
class NormalizedOfferProduct:
    external_product_id: str
    external_variant_id: str
    handle: str
    sku: str | None
    brand: str
    name: str
    variant: str  # Perfume Oil | EDP | EDT | Parfum | Extrait | Cologne | Body Mist
    size_ml: int  # 0 if retailer did not publish bottle volume
    category: str
    image_url: str | None
    description_excerpt: str
    product_url: str
    price: float
    compare_at_price: float | None
    currency: str
    in_stock: bool | None
    discount_percent: float | None = None
    discount_label: str | None = None
    discount_start_at: datetime | None = None
    discount_end_at: datetime | None = None
    gtin: str | None = None
    source_type: str = "public-shopify-json"
    tags: list[str] = field(default_factory=list)


@dataclass
class ConnectorAccessCheck:
    allowed: bool
    access_method: str
    robots_url: str
    summary: str


class BaseRetailerConnector(ABC):
    key: str
    display_name: str
    base_url: str
    domain: str
    default_currency: str

    def __init__(self, user_agent: str, timeout: float = 20.0) -> None:
        self.user_agent = user_agent
        self.timeout = timeout

    def _headers(self) -> dict[str, str]:
        return {
            "User-Agent": self.user_agent,
            "Accept": "application/json, text/plain;q=0.9, */*;q=0.8",
        }

    async def check_robots_txt(self, target_url: str) -> tuple[bool, str]:
        """Fetch and verify target_url against the retailer's live robots.txt."""
        robots_url = f"{self.base_url.rstrip('/')}/robots.txt"
        async with httpx.AsyncClient(
            timeout=self.timeout, follow_redirects=True, headers=self._headers()
        ) as client:
            response = await client.get(robots_url)
            if response.status_code != 200:
                return False, f"robots.txt returned HTTP {response.status_code}; halting automated access."

        parser = RobotFileParser()
        parser.parse(response.text.splitlines())
        allowed = parser.can_fetch("*", target_url)
        note = (
            "Allowed by live robots.txt."
            if allowed
            else f"Disallowed by live robots.txt for {target_url}."
        )
        return allowed, note

    @abstractmethod
    async def verify_access(self) -> ConnectorAccessCheck:
        raise NotImplementedError

    @abstractmethod
    async def fetch_single_product(self, product_url: str) -> list[NormalizedOfferProduct]:
        raise NotImplementedError

    @abstractmethod
    async def fetch_catalogue(self, max_pages: int = 10) -> list[NormalizedOfferProduct]:
        raise NotImplementedError
