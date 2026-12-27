from __future__ import annotations

import io
import re
from dataclasses import dataclass

import numpy as np
from PIL import Image, ImageFilter, ImageOps
from rapidfuzz import fuzz
from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..models import PerfumeProduct
from .gemini_identifier import GeminiExtractionSchema, ValidatedImage

_SIZE_ML_RE = re.compile(r"\b(\d{1,4}(?:\.\d{1,2})?)\s*m[li1]\b", re.IGNORECASE)
_SIZE_FLOZ_RE = re.compile(r"\b(\d{1,2}(?:\.\d{1,2})?)\s*fl\.?\s*oz\b", re.IGNORECASE)

_ocr_engine_singleton: object | None = None


def _get_ocr_engine():  # type: ignore[no-untyped-def]
    global _ocr_engine_singleton
    if _ocr_engine_singleton is None:
        from rapidocr_onnxruntime import RapidOCR

        _ocr_engine_singleton = RapidOCR()
    return _ocr_engine_singleton


@dataclass
class LocalOcrResult:
    extracted: GeminiExtractionSchema
    raw_text: str
    ocr_lines: list[dict[str, object]]
    engine_name: str = "rapidocr-onnxruntime"


def _run_ocr_on_pil(pil_img: Image.Image) -> list[tuple[str, float]]:
    engine = _get_ocr_engine()
    arr = np.array(pil_img.convert("RGB"))
    result, _elapsed = engine(arr)
    if not result:
        return []

    lines: list[tuple[str, float]] = []
    for entry in result:
        # RapidOCR returns [bbox, text, confidence]
        if len(entry) >= 3:
            text = str(entry[1]).strip()
            try:
                conf = float(entry[2])
            except (TypeError, ValueError):
                conf = 0.0
            if text and conf >= 0.42:
                lines.append((text, conf))
    return lines


def _extract_text_from_image(validated: ValidatedImage) -> list[tuple[str, float]]:
    with Image.open(io.BytesIO(validated.raw_bytes)) as img:
        base = ImageOps.exif_transpose(img).convert("RGB")
        # Resize very large photos down to speed up local CPU inference while keeping text crisp
        max_side = 1600
        if max(base.size) > max_side:
            ratio = max_side / max(base.size)
            base = base.resize(
                (max(1, int(base.size[0] * ratio)), max(1, int(base.size[1] * ratio))),
                Image.Resampling.LANCZOS,
            )

        pass1 = _run_ocr_on_pil(base)
        joined1 = " ".join(t for t, _ in pass1)
        if len(re.sub(r"[^A-Za-z0-9]", "", joined1)) >= 6:
            return pass1

        # Pass 2: enhanced contrast & subtle sharpening for metallic/foil perfume labels
        enhanced = ImageOps.autocontrast(base.convert("L"), cutoff=1).convert("RGB")
        enhanced = enhanced.filter(ImageFilter.UnsharpMask(radius=1.5, percent=140, threshold=2))
        pass2 = _run_ocr_on_pil(enhanced)

        # Merge unique readings preferring pass2 if richer
        if len(" ".join(t for t, _ in pass2)) > len(joined1):
            return pass2
        return pass1


def _detect_concentration(text: str) -> str:
    low = text.lower()
    if any(
        term in low
        for term in ("concentrated perfume oil", "perfume oil", "attar", "dehn el oud", "cpo")
    ):
        return "Perfume Oil"
    if "extrait" in low:
        return "Extrait"
    if "eau de toilette" in low or re.search(r"\bedt\b", low):
        return "EDT"
    if "eau de parfum" in low or re.search(r"\bedp\b", low):
        return "EDP"
    if any(term in low for term in ("hair perfume", "hair mist", "body mist", "parfum cheveux", "fragrance mist")):
        return "Body Mist"
    if "cologne" in low or "eau de cologne" in low:
        return "Cologne"
    if "parfum" in low:
        return "Parfum"
    return "unknown"


def _detect_size(text: str) -> tuple[int | None, str]:
    m = _SIZE_ML_RE.search(text)
    if m:
        try:
            ml = int(round(float(m.group(1))))
            if 1 <= ml <= 2000:
                return ml, f"{ml} ml"
        except ValueError:
            pass
    oz = _SIZE_FLOZ_RE.search(text)
    if oz:
        try:
            raw_oz = float(oz.group(1))
            ml = int(round(raw_oz * 29.5735))
            if 1 <= ml <= 2000:
                return ml, f"{raw_oz:g} fl oz ({ml} ml)"
        except ValueError:
            pass
    return None, "unknown"


def _norm(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9\s]", " ", text.lower())).strip()


def _detect_brand_from_db(text_norm: str, products: list[PerfumeProduct]) -> tuple[str, float]:
    brands = sorted({p.brand for p in products if p.brand})
    best_brand = "unknown"
    best_score = 0.0
    for brand in brands:
        b_norm = _norm(brand)
        if not b_norm:
            continue
        score = max(
            fuzz.partial_ratio(b_norm, text_norm),
            fuzz.token_set_ratio(b_norm, text_norm),
        )
        # Short brand words need a tighter threshold to prevent false positives
        threshold = 82 if len(b_norm) >= 8 else 90
        if score >= threshold and score > best_score:
            best_score = float(score)
            best_brand = brand
    return best_brand, best_score


def _detect_best_product_name(
    text_norm: str,
    brand_detected: str,
    products: list[PerfumeProduct],
) -> tuple[PerfumeProduct | None, float]:
    best_prod: PerfumeProduct | None = None
    best_score = 0.0

    # Strip boilerplate label words so fuzzy ratio focuses on the fragrance title
    cleaned_ocr = re.sub(
        r"\b(swiss arabian|eau de parfum|eau de toilette|concentrated perfume oil|perfume oil|"
        r"made in uae|made in france|parfum cheveux|hair perfume|vaporisateur|natural spray|"
        r"fl oz|ml|e)\b",
        " ",
        text_norm,
    )
    cleaned_ocr = re.sub(r"\s+", " ", cleaned_ocr).strip() or text_norm

    for prod in products:
        p_name_raw = re.sub(r"\s*-\s*\d+\s*ml\b", "", prod.name, flags=re.IGNORECASE).strip()
        p_norm = _norm(p_name_raw)
        if not p_norm or len(p_norm) < 3:
            continue

        # Combine direct substring/partial match with token-set ratio for curved/split labels
        partial = float(fuzz.partial_ratio(p_norm, cleaned_ocr))
        token_set = float(fuzz.token_set_ratio(p_norm, cleaned_ocr))
        direct = float(fuzz.ratio(p_norm, cleaned_ocr))
        score = max(partial * 0.92 + direct * 0.08, token_set * 0.85 + partial * 0.15)

        if p_norm in text_norm:
            score = max(score, 95.0)
            # Slightly prefer longer exact title matches (e.g. "Layali Rubis" over "Layali")
            score += min(4.0, len(p_norm) * 0.2)

        if brand_detected != "unknown" and prod.brand.lower() == brand_detected.lower():
            score += 2.0

        # Avoid accidental short-word hits like "oud" matching generic text unless strong
        min_threshold = 76.0 if len(p_norm) >= 6 else 86.0
        if score >= min_threshold and score > best_score:
            best_score = score
            best_prod = prod

    return best_prod, min(100.0, best_score)


def identify_perfume_with_local_ocr(
    validated: ValidatedImage,
    db: Session,
    *,
    brand_hint: str | None = None,
    size_hint_ml: str | None = None,
) -> LocalOcrResult:
    """Free, offline OCR fallback using RapidOCR (ONNX Runtime) + RapidFuzz catalogue lookup."""
    lines = _extract_text_from_image(validated)
    raw_text = " ".join(text for text, _ in lines).strip()
    ocr_lines_payload = [
        {"text": text, "confidence": round(conf, 3)} for text, conf in lines
    ]

    if not raw_text or len(re.sub(r"[^A-Za-z0-9]", "", raw_text)) < 3:
        return LocalOcrResult(
            extracted=GeminiExtractionSchema(
                is_perfume_image=False,
                brand="unknown",
                name="unknown",
                variant="unknown",
                concentration="unknown",
                bottle_size_ml=None,
                bottle_size_label="unknown",
                confidence=0.0,
                rationale=(
                    "Local OCR could not read any legible text on the bottle or label. "
                    "No product name, size, or price was guessed."
                ),
            ),
            raw_text="",
            ocr_lines=[],
        )

    text_norm = _norm(raw_text)
    avg_ocr_conf = sum(c for _, c in lines) / len(lines) if lines else 0.0

    # Parse ONLY explicitly readable attributes from OCR text
    concentration = _detect_concentration(raw_text)
    size_ml, size_label = _detect_size(raw_text)

    if size_ml is None and size_hint_ml and size_hint_ml.isdigit():
        # Respect user hint ONLY as explicitly labeled hint? No: stay strict — never invent label size!
        pass

    all_products = list(
        db.scalars(select(PerfumeProduct).options(selectinload(PerfumeProduct.offers))).all()
    )

    brand, brand_score = _detect_brand_from_db(text_norm, all_products)
    if brand == "unknown" and brand_hint and brand_hint.strip():
        hint_norm = _norm(brand_hint)
        if hint_norm and fuzz.partial_ratio(hint_norm, text_norm) >= 80:
            brand = brand_hint.strip()
            brand_score = 85.0

    matched_prod, name_score = _detect_best_product_name(text_norm, brand, all_products)

    detected_name = "unknown"
    detected_variant = "unknown"
    if matched_prod is not None:
        detected_name = matched_prod.name
        if brand == "unknown":
            brand = matched_prod.brand
        if concentration == "unknown":
            # Keep concentration honest: only say 'unknown' unless OCR literally read concentration text
            detected_variant = "unknown"
        else:
            detected_variant = concentration
        overall_conf = round(min(0.95, (name_score / 100.0) * 0.72 + avg_ocr_conf * 0.28), 3)
        rationale = (
            f"Local OCR read \"{raw_text[:180]}\" and fuzzy-matched '{matched_prod.brand} "
            f"{matched_prod.name}' ({name_score:.0f}% text similarity, avg OCR confidence "
            f"{avg_ocr_conf * 100:.0f}%)."
        )
    else:
        overall_conf = round(min(0.55, (brand_score / 100.0) * 0.4 + avg_ocr_conf * 0.25), 3)
        rationale = (
            f"Local OCR read \"{raw_text[:180]}\", but could not reliably match a perfume name "
            "in the imported SQLite catalogue. Unverified fields remain 'unknown'."
        )

    is_perfume_signal = (
        matched_prod is not None
        or brand != "unknown"
        or concentration != "unknown"
        or size_ml is not None
    )

    return LocalOcrResult(
        extracted=GeminiExtractionSchema(
            is_perfume_image=is_perfume_signal,
            brand=brand,
            name=detected_name,
            variant=detected_variant,
            concentration=concentration,
            bottle_size_ml=size_ml,
            bottle_size_label=size_label,
            confidence=overall_conf if is_perfume_signal else 0.0,
            rationale=rationale,
        ),
        raw_text=raw_text,
        ocr_lines=ocr_lines_payload,
    )
