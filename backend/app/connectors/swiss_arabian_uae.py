from __future__ import annotations

import asyncio
import html
import re
from datetime import datetime
from urllib.parse import urlparse

import httpx

from ..currency import normalize_currency
from .base import BaseRetailerConnector, ConnectorAccessCheck, NormalizedOfferProduct

_TAG_RE = re.compile(r"<[^>]+>")
_WHITESPACE_RE = re.compile(r"\s+")
_SIZE_ML_RE = re.compile(r"\b(\d{1,4}(?:\.\d{1,2})?)\s*ml\b", re.IGNORECASE)
_SIZE_FLOZ_RE = re.compile(r"\b(\d{1,2}(?:\.\d{1,2})?)\s*fl\.?\s*oz\b", re.IGNORECASE)
_PROMO_PCT_RE = re.compile(r"\b(\d{1,2})\s*%\s*off\b", re.IGNORECASE)
_UAE_PCT_RE = re.compile(r"\buae\s*(\d{1,2})\s*%\b", re.IGNORECASE)
_HANDLE_RE = re.compile(r"/products/([a-zA-Z0-9._-]+)")
_PRICE_VALID_RE = re.compile(r'"priceValidUntil"\s*:\s*"([^"]+)"')

# Keywords identifying perfume & perfume oil listings in the catalogue
_FRAGRANCE_INCLUDE_TERMS = (
    "perfume",
    "eau de parfum",
    "eau de toilette",
    "edp",
    "edt",
    "parfum",
    "extrait",
    "cologne",
    "attar",
    "cpo",
    "concentrated",
    "oil",
    "mukhallat",
    "dehn",
    "oud",
    "mist",
    "body spray",
    "fragrance",
    "roll-on",
    "roll on",
)

# Clear non-perfume accessory exclusions so catalogue stays focused on perfumes/oils
_NON_PERFUME_TERMS = (
    "gift bag",
    "shopping bag",
    "charcoal",
    "burner",
    "mabkhara",
    "incense holder",
    "empty bottle",
    "carrier bag",
    "tester strip",
    "blotter",
    "voucher",
    "gift card",
)


def _strip_html(raw: str | None) -> str:
    if not raw:
        return ""
    text = _TAG_RE.sub(" ", raw)
    return _WHITESPACE_RE.sub(" ", html.unescape(text)).strip()


def _parse_iso_dt(raw: str | None) -> datetime | None:
    if not raw:
        return None
    try:
        cleaned = raw.strip().replace("Z", "+00:00")
        return datetime.fromisoformat(cleaned)
    except ValueError:
        return None


def _normalize_brand(vendor: str | None) -> str:
    raw = (vendor or "Swiss Arabian").strip()
    if "swiss arabian" in raw.lower():
        return "Swiss Arabian"
    return raw


def _parse_concentration(title: str, handle: str, tags: list[str], body_text: str) -> str:
    haystack = " ".join([title, handle.replace("-", " "), " ".join(tags), body_text[:300]]).lower()
    if (
        "concentrated perfume oil" in haystack
        or "perfume oil" in haystack
        or "attar" in haystack
        or "dehn el oud" in haystack
        or "cpo" in haystack.split()
        or "oil" in " ".join(tags).lower()
    ):
        return "Perfume Oil"
    if "extrait" in haystack:
        return "Extrait"
    if "eau de toilette" in haystack or re.search(r"\bedt\b", haystack):
        return "EDT"
    if "eau de parfum" in haystack or re.search(r"\bedp\b", haystack):
        return "EDP"
    if "body mist" in haystack or "hair mist" in haystack or "fragrance mist" in haystack:
        return "Body Mist"
    if "cologne" in haystack:
        return "Cologne"
    if "parfum" in haystack:
        return "Parfum"
    return "EDP"


def _parse_category(title: str, tags: list[str], variant: str) -> str:
    joined = f"{title} {' '.join(tags)}".lower()
    if "concentrated perfume oil" in joined or "perfume oil" in joined or variant == "Perfume Oil":
        return "Concentrated Perfume Oil"
    if "bakhoor" in joined or "incense" in joined or "muattar" in joined or "dokhoon" in joined:
        return "Home Fragrance / Bakhoor"
    if "gift set" in joined or "discovery" in joined or "bundle" in joined:
        return "Perfume Set"
    if "mist" in joined:
        return "Mist"
    return "Perfume"


def _parse_size_ml(variant_title: str, title: str, handle: str, body_text: str) -> int:
    for source in (variant_title, title, handle.replace("-", " "), body_text[:450]):
        if not source or source.lower() == "default title":
            continue
        match = _SIZE_ML_RE.search(source)
        if match:
            try:
                val = int(round(float(match.group(1))))
                if 1 <= val <= 2000:
                    return val
            except ValueError:
                pass
        oz_match = _SIZE_FLOZ_RE.search(source)
        if oz_match:
            try:
                val = int(round(float(oz_match.group(1)) * 29.5735))
                if 1 <= val <= 2000:
                    return val
            except ValueError:
                pass
    return 0


def _extract_tags(raw_tags: object) -> list[str]:
    if isinstance(raw_tags, list):
        return [str(t).strip() for t in raw_tags if str(t).strip()]
    if isinstance(raw_tags, str):
        return [t.strip() for t in raw_tags.split(",") if t.strip()]
    return []


def _extract_discount_info(
    price: float, compare_at: float | None, tags: list[str]
) -> tuple[float | None, str | None]:
    if compare_at is not None and compare_at > price and compare_at > 0:
        pct = round(((compare_at - price) / compare_at) * 100, 1)
        return pct, f"{pct:g}% off (compare-at price)"

    # Inspect published promo tags honestly without inventing a compare-at price
    for tag in tags:
        m = _PROMO_PCT_RE.search(tag)
        if m:
            pct = float(m.group(1))
            return pct, f"{int(pct)}% off promo tag (published timing not announced)"
        m2 = _UAE_PCT_RE.search(tag)
        if m2:
            pct = float(m2.group(1))
            return pct, f"UAE {int(pct)}% promo tag (verify at checkout)"
    for tag in tags:
        if "buy " in tag.lower() and "off" in tag.lower():
            return None, f"Promo tag: {tag}"
    return None, None


def _is_perfume_or_oil(title: str, tags: list[str], handle: str, product_type: str) -> bool:
    haystack = " ".join([title, " ".join(tags), handle.replace("-", " "), product_type]).lower()
    if any(term in haystack for term in _NON_PERFUME_TERMS):
        return False
    # Exclude pure bakhoor/incense chips unless it explicitly says perfume/oil
    if any(x in haystack for x in ("bakhoor", "dokhoon", "muattar", "dukhoon")) and not any(
        y in haystack for y in ("perfume", "oil", "edp", "edt", "parfum", "mist")
    ):
        return False
    return any(term in haystack for term in _FRAGRANCE_INCLUDE_TERMS)


class SwissArabianUAEConnector(BaseRetailerConnector):
    key = "swiss_arabian_uae"
    display_name = "Swiss Arabian UAE"
    base_url = "https://uae.swissarabian.com"
    domain = "uae.swissarabian.com"
    default_currency = "AED"

    def extract_handle(self, product_url: str) -> str:
        parsed = urlparse(product_url.strip())
        host = (parsed.hostname or "").lower().removeprefix("www.")
        if host != self.domain:
            raise ValueError(f"Expected {self.domain} product URL, got '{host or product_url}'.")
        match = _HANDLE_RE.search(parsed.path)
        if not match:
            raise ValueError(f"Could not extract Shopify product handle from URL: {product_url}")
        return match.group(1).strip()

    async def verify_access(self) -> ConnectorAccessCheck:
        robots_url = f"{self.base_url}/robots.txt"
        test_target = f"{self.base_url}/products.json?limit=1&page=1"
        allowed, note = await self.check_robots_txt(test_target)
        if not allowed:
            return ConnectorAccessCheck(
                allowed=False,
                access_method="blocked",
                robots_url=robots_url,
                summary=note,
            )
        return ConnectorAccessCheck(
            allowed=True,
            access_method="public-shopify-json",
            robots_url=robots_url,
            summary=(
                "Live robots.txt allows /products/ and /products.json on uae.swissarabian.com "
                "(disallowed sale/cart/checkout paths are strictly skipped). Formal written API "
                "approval is still recommended for high-frequency commercial monitoring."
            ),
        )

    def _map_product_payload(
        self,
        raw: dict[str, object],
        *,
        availability_map: dict[int, bool] | None = None,
        currency_override: str | None = None,
        discount_end_at: datetime | None = None,
    ) -> list[NormalizedOfferProduct]:
        handle = str(raw.get("handle") or "").strip()
        title_raw = str(raw.get("title") or "").strip()
        if not handle or not title_raw:
            return []

        product_id = str(raw.get("id") or handle)
        brand = _normalize_brand(str(raw.get("vendor") or "Swiss Arabian"))
        tags = _extract_tags(raw.get("tags"))
        product_type = str(raw.get("product_type") or "")
        body_text = _strip_html(str(raw.get("body_html") or ""))
        description_excerpt = body_text[:400]

        images = raw.get("images")
        image_url: str | None = None
        if isinstance(images, list) and images:
            first = images[0]
            if isinstance(first, dict) and first.get("src"):
                image_url = str(first["src"])

        variant_label = _parse_concentration(title_raw, handle, tags, body_text)
        category = _parse_category(title_raw, tags, variant_label)

        raw_variants = raw.get("variants")
        if not isinstance(raw_variants, list) or not raw_variants:
            return []

        results: list[NormalizedOfferProduct] = []
        for idx, var in enumerate(raw_variants):
            if not isinstance(var, dict):
                continue
            price_raw = var.get("price")
            if price_raw in (None, ""):
                continue
            try:
                price = float(str(price_raw))
            except ValueError:
                continue
            if price <= 0:
                continue

            compare_raw = var.get("compare_at_price")
            compare_at: float | None = None
            if compare_raw not in (None, "", "0", "0.00"):
                try:
                    parsed_cmp = float(str(compare_raw))
                    if parsed_cmp > 0:
                        compare_at = parsed_cmp
                except ValueError:
                    compare_at = None

            var_id_raw = var.get("id")
            var_id = str(var_id_raw or f"{product_id}-{idx}")
            var_title = str(var.get("title") or "").strip()
            sku = str(var.get("sku")).strip() if var.get("sku") else None
            gtin = str(var.get("barcode")).strip() if var.get("barcode") else None

            currency = normalize_currency(
                str(var.get("price_currency") or currency_override or self.default_currency),
                self.default_currency,
            )

            in_stock: bool | None = None
            if isinstance(var.get("available"), bool):
                in_stock = bool(var["available"])
            elif availability_map and var_id_raw is not None:
                try:
                    in_stock = availability_map.get(int(var_id_raw))
                except (TypeError, ValueError):
                    in_stock = None

            size_ml = _parse_size_ml(var_title, title_raw, handle, body_text)
            discount_pct, discount_label = _extract_discount_info(price, compare_at, tags)

            product_name = title_raw.title() if title_raw.isupper() else title_raw
            if var_title and var_title.lower() != "default title" and len(raw_variants) > 1:
                product_name = f"{product_name} ({var_title})"

            product_url = f"{self.base_url}/products/{handle}"
            if len(raw_variants) > 1 and var_id_raw:
                product_url = f"{product_url}?variant={var_id_raw}"

            results.append(
                NormalizedOfferProduct(
                    external_product_id=product_id,
                    external_variant_id=var_id,
                    handle=handle,
                    sku=sku,
                    brand=brand,
                    name=product_name,
                    variant=variant_label,
                    size_ml=size_ml,
                    category=category,
                    image_url=image_url,
                    description_excerpt=description_excerpt,
                    product_url=product_url,
                    price=round(price, 2),
                    compare_at_price=round(compare_at, 2) if compare_at is not None else None,
                    currency=currency,
                    in_stock=in_stock,
                    discount_percent=discount_pct,
                    discount_label=discount_label,
                    discount_start_at=None,  # Swiss Arabian does not publish promo start timestamps
                    discount_end_at=discount_end_at,  # Parsed only if priceValidUntil is published
                    gtin=gtin,
                    source_type="public-shopify-json",
                    tags=tags,
                )
            )
        return results

    async def fetch_single_product(self, product_url: str) -> list[NormalizedOfferProduct]:
        handle = self.extract_handle(product_url)
        json_url = f"{self.base_url}/products/{handle}.json"
        js_url = f"{self.base_url}/products/{handle}.js"
        page_url = f"{self.base_url}/products/{handle}"

        allowed, note = await self.check_robots_txt(json_url)
        if not allowed:
            raise PermissionError(note)

        async with httpx.AsyncClient(
            timeout=self.timeout, follow_redirects=True, headers=self._headers()
        ) as client:
            resp = await client.get(json_url)
            if resp.status_code != 200:
                raise RuntimeError(f"Retailer returned HTTP {resp.status_code} for {json_url}")
            product_payload = resp.json().get("product")
            if not isinstance(product_payload, dict):
                raise RuntimeError("Unexpected Shopify product JSON structure.")

            # Fetch live variant availability from .js endpoint (allowed by robots.txt)
            availability_map: dict[int, bool] = {}
            try:
                js_resp = await client.get(js_url)
                if js_resp.status_code == 200:
                    js_data = js_resp.json()
                    for v in js_data.get("variants", []):
                        if isinstance(v, dict) and v.get("id") is not None and isinstance(v.get("available"), bool):
                            availability_map[int(v["id"])] = bool(v["available"])
            except Exception:
                pass

            # Check HTML JSON-LD only for published priceValidUntil (never invent promo dates)
            discount_end_at: datetime | None = None
            try:
                page_resp = await client.get(page_url)
                if page_resp.status_code == 200:
                    m = _PRICE_VALID_RE.search(page_resp.text)
                    if m:
                        discount_end_at = _parse_iso_dt(m.group(1))
            except Exception:
                pass

        return self._map_product_payload(
            product_payload,
            availability_map=availability_map,
            currency_override=self.default_currency,
            discount_end_at=discount_end_at,
        )

    async def fetch_catalogue(self, max_pages: int = 10) -> list[NormalizedOfferProduct]:
        first_page_url = f"{self.base_url}/products.json?limit=250&page=1"
        allowed, note = await self.check_robots_txt(first_page_url)
        if not allowed:
            raise PermissionError(note)

        items: list[NormalizedOfferProduct] = []
        async with httpx.AsyncClient(
            timeout=self.timeout, follow_redirects=True, headers=self._headers()
        ) as client:
            for page in range(1, max_pages + 1):
                url = f"{self.base_url}/products.json?limit=250&page={page}"
                resp = await client.get(url)
                if resp.status_code != 200:
                    if page == 1:
                        raise RuntimeError(f"Catalogue endpoint returned HTTP {resp.status_code}")
                    break

                products = resp.json().get("products")
                if not isinstance(products, list) or not products:
                    break

                for raw in products:
                    if not isinstance(raw, dict):
                        continue
                    title = str(raw.get("title") or "")
                    handle = str(raw.get("handle") or "")
                    tags = _extract_tags(raw.get("tags"))
                    product_type = str(raw.get("product_type") or "")
                    if not _is_perfume_or_oil(title, tags, handle, product_type):
                        continue
                    items.extend(
                        self._map_product_payload(raw, currency_override=self.default_currency)
                    )

                if len(products) < 250:
                    break
                await asyncio.sleep(0.35)  # Polite pacing between pages

        return items
