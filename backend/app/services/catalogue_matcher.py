from __future__ import annotations

import re
from dataclasses import dataclass

from rapidfuzz import fuzz
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..models import PerfumeProduct
from ..schemas import PerfumeProductOut
from .gemini_identifier import GeminiExtractionSchema
from .serializer import serialize_perfume

_STOP_WORDS = {
    "perfume",
    "fragrance",
    "eau",
    "de",
    "parfum",
    "toilette",
    "edp",
    "edt",
    "oil",
    "concentrated",
    "spray",
    "for",
    "men",
    "women",
    "unisex",
    "the",
    "and",
    "of",
    "by",
    "uae",
    "ml",
    "fl",
    "oz",
    "unknown",
}


def _tokenize(text: str) -> set[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return {t for t in tokens if len(t) >= 2 and t not in _STOP_WORDS}


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", " ", text.lower())).strip()


@dataclass
class CatalogueMatch:
    product: PerfumeProductOut
    score: float
    match_reason: str


def find_catalogue_matches(
    db: Session,
    extracted: GeminiExtractionSchema,
    *,
    limit: int = 8,
) -> list[CatalogueMatch]:
    """Search existing SQLite perfume catalogue using exact + fuzzy text matching."""
    if not extracted.is_perfume_image:
        return []
    if extracted.name == "unknown" and extracted.brand == "unknown":
        return []
    if extracted.name == "unknown":
        # Avoid dumping unrelated brand-only products when no perfume title was identified
        return []

    query_name = _norm(re.sub(r"\s*-\s*\d+\s*ml\b", "", extracted.name, flags=re.IGNORECASE))
    query_variant = "" if extracted.variant == "unknown" else _norm(extracted.variant)
    query_brand = "" if extracted.brand == "unknown" else _norm(extracted.brand)
    query_conc = "" if extracted.concentration == "unknown" else extracted.concentration.lower()

    name_tokens = _tokenize(f"{query_name} {query_variant}")
    brand_tokens = _tokenize(query_brand)

    all_products = list(
        db.scalars(select(PerfumeProduct).options(selectinload(PerfumeProduct.offers))).all()
    )

    scored: list[CatalogueMatch] = []
    for prod in all_products:
        prod_name_clean = re.sub(r"\s*-\s*\d+\s*ml\b", "", prod.name, flags=re.IGNORECASE)
        prod_name = _norm(prod_name_clean)
        prod_brand = _norm(prod.brand)
        prod_conc = (prod.variant or "").lower()
        prod_name_tokens = _tokenize(prod_name)

        score = 0.0
        reasons: list[str] = []

        # Name matching: exact > substring > fuzzy similarity > token overlap
        if query_name:
            fuzzy_ratio = float(fuzz.token_sort_ratio(query_name, prod_name)) / 100.0
            fuzzy_partial = float(fuzz.partial_ratio(query_name, prod_name)) / 100.0

            if query_name == prod_name:
                score += 0.62
                reasons.append("Exact name match")
            elif len(query_name) >= 4 and query_name in prod_name:
                extra_tokens = len(prod_name_tokens - name_tokens)
                score += max(0.36, 0.50 - 0.04 * extra_tokens)
                reasons.append("Name contains detected title")
            elif prod_name and len(prod_name) >= 4 and prod_name in query_name:
                score += 0.45
                reasons.append("Catalogue name contained in detection")
            elif fuzzy_ratio >= 0.78:
                score += 0.52 * fuzzy_ratio
                reasons.append(f"Fuzzy name match ({int(round(fuzzy_ratio * 100))}%)")
            elif name_tokens and prod_name_tokens and (name_tokens & prod_name_tokens):
                overlap = name_tokens & prod_name_tokens
                ratio = len(overlap) / max(len(name_tokens), len(prod_name_tokens))
                score += 0.48 * max(ratio, fuzzy_partial * 0.65)
                reasons.append(f"Name tokens: {', '.join(sorted(overlap))}")

        # Variant bonus when name matched
        if (
            query_variant
            and query_variant in prod_name
            and score > 0
            and "Exact name match" not in reasons
        ):
            score += 0.08
            reasons.append(f"Variant '{extracted.variant}' matched")

        # Brand match
        if query_brand:
            brand_fuzzy = float(fuzz.partial_ratio(query_brand, prod_brand))
            if query_brand in prod_brand or prod_brand in query_brand:
                score += 0.22
                reasons.append("Brand match")
            elif brand_fuzzy >= 84 or (brand_tokens and (brand_tokens & _tokenize(prod_brand))):
                score += 0.16
                reasons.append("Fuzzy brand match")

        # Require meaningful name similarity — never return random noise
        if score < 0.36:
            continue

        # Concentration bonus
        if query_conc and query_conc == prod_conc:
            score += 0.10
            reasons.append(f"Concentration match ({prod.variant})")

        # Bottle size match / gentle mismatch penalty when both sizes are known
        if extracted.bottle_size_ml and prod.size_ml:
            if extracted.bottle_size_ml == prod.size_ml:
                score += 0.12
                reasons.append(f"Exact size ({prod.size_ml} ml)")
            else:
                score -= 0.12

        final_score = round(max(0.0, min(1.0, score)), 3)
        if final_score >= 0.40:
            scored.append(
                CatalogueMatch(
                    product=serialize_perfume(prod),
                    score=final_score,
                    match_reason=" · ".join(reasons) if reasons else "Fuzzy catalogue match",
                )
            )

    scored.sort(key=lambda m: (m.score, -(m.product.lowestPrice or 999999)), reverse=True)
    return scored[:limit]
