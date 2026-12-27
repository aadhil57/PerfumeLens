from __future__ import annotations

from fastapi import APIRouter, Depends, File, Form, HTTPException, UploadFile
from sqlalchemy.orm import Session

from ..config import settings
from ..database import get_db
from ..services.catalogue_matcher import find_catalogue_matches
from ..services.gemini_identifier import (
    GeminiExtractionSchema,
    GeminiServiceError,
    ImageValidationError,
    identify_perfume_with_gemini,
    validate_uploaded_image,
)
from ..services.local_ocr_identifier import identify_perfume_with_local_ocr

router = APIRouter(tags=["AI Identification"])


def _build_response(
    *,
    extracted: GeminiExtractionSchema,
    db: Session,
    method: str,
    provider: str,
    model: str,
    fallback_used: bool,
    fallback_reason: str | None,
    ocr_text: str | None = None,
) -> dict[str, object]:
    catalogue_matches = find_catalogue_matches(db, extracted, limit=8)

    detected_payload = {
        "isPerfumeImage": extracted.is_perfume_image,
        "brand": extracted.brand,
        "name": extracted.name,
        "variant": extracted.variant,
        "concentration": extracted.concentration,
        "bottleSizeMl": extracted.bottle_size_ml,
        "bottleSizeLabel": extracted.bottle_size_label,
        "confidence": round(extracted.confidence, 3),
        "rationale": extracted.rationale,
    }

    candidates_payload = [
        {
            "perfumeId": m.product.id,
            "brand": m.product.brand,
            "name": m.product.name,
            "variant": m.product.variant,
            "sizeMl": m.product.sizeMl if m.product.sizeMl > 0 else None,
            "confidence": m.score,
            "rationale": m.match_reason,
        }
        for m in catalogue_matches
    ]

    matches_payload = [
        {
            "score": m.score,
            "matchReason": m.match_reason,
            "product": m.product.model_dump(),
        }
        for m in catalogue_matches
    ]

    if not extracted.is_perfume_image:
        return {
            "status": "uncertain",
            "method": method,
            "provider": provider,
            "model": model,
            "fallbackUsed": fallback_used,
            "fallbackReason": fallback_reason,
            "ocrText": ocr_text,
            "detected": detected_payload,
            "candidates": [],
            "matches": [],
            "rawMessage": (
                "No legible perfume label text or bottle identity could be verified. "
                "Details were returned as 'unknown' and no products or prices were invented."
            ),
        }

    if catalogue_matches:
        return {
            "status": "matched",
            "method": method,
            "provider": provider,
            "model": model,
            "fallbackUsed": fallback_used,
            "fallbackReason": fallback_reason,
            "ocrText": ocr_text,
            "detected": detected_payload,
            "candidates": candidates_payload,
            "matches": matches_payload,
            "rawMessage": (
                f"Identified via {provider} ({model}) and matched {len(catalogue_matches)} "
                "product(s) in your SQLite catalogue with verified retailer data."
            ),
        }

    has_identity = extracted.brand != "unknown" or extracted.name != "unknown"
    return {
        "status": "uncertain",
        "method": method,
        "provider": provider,
        "model": model,
        "fallbackUsed": fallback_used,
        "fallbackReason": fallback_reason,
        "ocrText": ocr_text,
        "detected": detected_payload,
        "candidates": [],
        "matches": [],
        "rawMessage": (
            f"Analyzed via {provider} ({model}), but no matching perfume was found in your "
            "SQLite catalogue (currently Swiss Arabian UAE). No prices or product details were invented."
            if has_identity
            else f"Analyzed via {provider} ({model}), but bottle details could not be reliably identified ('unknown')."
        ),
    }


@router.post("/identify")
async def identify_perfume(
    image: UploadFile = File(...),
    brand_hint: str | None = Form(default=None),
    size_hint_ml: str | None = Form(default=None),
    prefer_local_ocr: bool = Form(default=False),
    db: Session = Depends(get_db),
) -> dict[str, object]:
    raw_bytes = await image.read()

    # 1. Validate actual image encoding, MIME type, dimensions, and size
    try:
        validated = validate_uploaded_image(raw_bytes, image.content_type)
    except ImageValidationError as exc:
        raise HTTPException(status_code=exc.status_code, detail=str(exc)) from exc

    fallback_reason: str | None = None

    # 2. Try Gemini Vision AI first (unless user explicitly opts for local OCR or key is missing)
    if prefer_local_ocr:
        fallback_reason = "Local OCR mode requested directly."
    elif not settings.gemini_api_key:
        fallback_reason = "GEMINI_API_KEY is not configured in backend/.env; using free local OCR."
    else:
        try:
            extracted, used_model = identify_perfume_with_gemini(
                validated,
                brand_hint=brand_hint,
                size_hint_ml=size_hint_ml,
            )
            return _build_response(
                extracted=extracted,
                db=db,
                method="gemini",
                provider="Gemini Vision",
                model=used_model,
                fallback_used=False,
                fallback_reason=None,
                ocr_text=None,
            )
        except GeminiServiceError as exc:
            fallback_reason = f"Gemini unavailable ({exc.error_code}): automatically fell back to free local OCR."

    # 3. Free local OCR fallback (RapidOCR ONNX Runtime + RapidFuzz SQLite catalogue lookup)
    try:
        ocr_result = identify_perfume_with_local_ocr(
            validated,
            db,
            brand_hint=brand_hint,
            size_hint_ml=size_hint_ml,
        )
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"Local OCR fallback failed: {str(exc)[:200]}",
        ) from exc

    return _build_response(
        extracted=ocr_result.extracted,
        db=db,
        method="local-ocr" if prefer_local_ocr else "local-ocr-fallback",
        provider="Local OCR (RapidOCR + RapidFuzz)",
        model=ocr_result.engine_name,
        fallback_used=not prefer_local_ocr,
        fallback_reason=fallback_reason,
        ocr_text=ocr_result.raw_text or None,
    )
