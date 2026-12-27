from __future__ import annotations

import io
import json
import re
from dataclasses import dataclass

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel, Field

from ..config import settings

# Prevent decompression-bomb images
Image.MAX_IMAGE_PIXELS = 25_000_000

ALLOWED_FORMATS: dict[str, str] = {
    "JPEG": "image/jpeg",
    "PNG": "image/png",
    "WEBP": "image/webp",
}

MAX_IMAGE_BYTES = 10 * 1024 * 1024  # 10 MB


class GeminiExtractionSchema(BaseModel):
    is_perfume_image: bool = Field(
        description="True only if the image clearly shows a perfume bottle, perfume oil, fragrance box, or label."
    )
    brand: str = Field(
        description="Official brand or fragrance house name if confidently visible/known, otherwise exactly 'unknown'."
    )
    name: str = Field(
        description="Specific fragrance name from the label if confidently readable/known, otherwise exactly 'unknown'."
    )
    variant: str = Field(
        description="Sub-line, edition, or flanker (e.g. Intense, Rubis, Oud, Royal) if present, otherwise exactly 'unknown'."
    )
    concentration: str = Field(
        description=(
            "One of: 'Perfume Oil', 'EDP', 'EDT', 'Parfum', 'Extrait', 'Cologne', 'Body Mist', or 'unknown'. "
            "Use 'unknown' if not explicitly visible or certain."
        )
    )
    bottle_size_ml: int | None = Field(
        default=None,
        description="Bottle volume in integer milliliters (convert fl oz to ml if clearly printed). Null if unreadable or not visible.",
    )
    bottle_size_label: str = Field(
        description="Printed size text (e.g. '100 ml', '15 ml', '3.4 fl oz'), or exactly 'unknown' if not visible."
    )
    confidence: float = Field(
        ge=0.0,
        le=1.0,
        description="Overall confidence between 0.0 and 1.0 that the identification is accurate.",
    )
    rationale: str = Field(
        description="Brief objective explanation of what text or visual cues were read from the image."
    )


@dataclass
class ValidatedImage:
    raw_bytes: bytes
    mime_type: str
    width: int
    height: int


class ImageValidationError(ValueError):
    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.status_code = status_code


class GeminiServiceError(RuntimeError):
    def __init__(self, message: str, status_code: int = 502, error_code: str = "api_error") -> None:
        super().__init__(message)
        self.status_code = status_code
        self.error_code = error_code


def validate_uploaded_image(raw_bytes: bytes, declared_mime: str | None) -> ValidatedImage:
    if not raw_bytes:
        raise ImageValidationError("Uploaded file is empty.", status_code=400)
    if len(raw_bytes) > MAX_IMAGE_BYTES:
        raise ImageValidationError("Image exceeds the 10 MB size limit.", status_code=413)

    if declared_mime and declared_mime.lower() not in {"image/jpeg", "image/jpg", "image/png", "image/webp"}:
        raise ImageValidationError(
            "Unsupported image format. Please upload a JPG, PNG, or WebP file.", status_code=400
        )

    try:
        with Image.open(io.BytesIO(raw_bytes)) as img:
            img_format = (img.format or "").upper()
            width, height = img.size
            img.verify()
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ImageValidationError(
            "The uploaded file is not a valid or readable image (JPG, PNG, or WebP).",
            status_code=400,
        ) from exc

    canonical_mime = ALLOWED_FORMATS.get(img_format)
    if not canonical_mime:
        raise ImageValidationError(
            f"Unsupported image encoding ({img_format or 'unknown'}). Use JPG, PNG, or WebP.",
            status_code=400,
        )
    if width < 32 or height < 32:
        raise ImageValidationError(
            "Image resolution is too low to identify a perfume label (minimum 32x32 pixels).",
            status_code=400,
        )

    return ValidatedImage(
        raw_bytes=raw_bytes,
        mime_type=canonical_mime,
        width=width,
        height=height,
    )


def _normalize_unknown(value: str | None) -> str:
    cleaned = (value or "").strip()
    if not cleaned or cleaned.lower() in {"none", "null", "n/a", "not visible", "not specified", "unreadable"}:
        return "unknown"
    return cleaned


def _normalize_concentration(value: str | None) -> str:
    cleaned = _normalize_unknown(value)
    if cleaned == "unknown":
        return "unknown"
    low = cleaned.lower()
    if "oil" in low or "attar" in low or "cpo" in low:
        return "Perfume Oil"
    if "extrait" in low:
        return "Extrait"
    if "eau de toilette" in low or re.search(r"\bedt\b", low):
        return "EDT"
    if "eau de parfum" in low or re.search(r"\bedp\b", low):
        return "EDP"
    if "mist" in low:
        return "Body Mist"
    if "cologne" in low:
        return "Cologne"
    if "parfum" in low:
        return "Parfum"
    return "unknown"


def _build_prompt(brand_hint: str | None, size_hint_ml: str | None) -> str:
    lines = [
        "You are PerfumeLens's fragrance identification specialist.",
        "Analyze the uploaded image carefully and extract ONLY details you can confidently read or verify from the visible bottle, box, cap, or label.",
        "STRICT HONESTY RULES:",
        "- If the image does NOT show a perfume bottle, perfume oil, fragrance box, or fragrance label, set is_perfume_image=false and set all text fields to 'unknown', bottle_size_ml=null, confidence=0.0.",
        "- NEVER guess or invent a brand, fragrance name, variant, concentration, bottle size, or price.",
        "- Whenever any field cannot be confidently identified, return exactly 'unknown' (and null for bottle_size_ml).",
        "- Distinguish 'Concentrated Perfume Oil' / 'Perfume Oil' / 'Attar' from EDP/EDT/Parfum accurately.",
        "- Extract bottle_size_ml ONLY when volume is clearly legible (convert fl oz to integer ml if explicitly printed, e.g. 3.4 fl oz -> 100).",
    ]
    if brand_hint:
        lines.append(
            f"Optional user brand hint (verify against image; ignore if contradicted): {brand_hint.strip()}"
        )
    if size_hint_ml:
        lines.append(
            f"Optional user size hint in ml (verify against image; ignore if contradicted): {size_hint_ml.strip()} ml"
        )
    return "\n".join(lines)


def _classify_api_error(exc: Exception) -> GeminiServiceError:
    status_code = getattr(exc, "code", None)
    raw_msg = str(exc)
    low = raw_msg.lower()

    if "free tier is not available" in low or "billing" in low:
        return GeminiServiceError(
            "Your Gemini API key is valid, but the Gemini API free tier is not available for this "
            "Google AI Studio project. Enable billing at https://aistudio.google.com/billing or use "
            "a key from an eligible project in backend/.env.",
            status_code=402,
            error_code="billing_required",
        )
    if status_code == 429 or "resource_exhausted" in low or "quota" in low or "rate limit" in low:
        return GeminiServiceError(
            "Gemini API quota or rate limit exceeded. Wait briefly or check your API billing/quota limits.",
            status_code=429,
            error_code="quota_exceeded",
        )
    if status_code in (401, 403) or "api_key_invalid" in low or "api key not valid" in low or "permission denied" in low:
        return GeminiServiceError(
            "Gemini API authentication failed. Verify that GEMINI_API_KEY in backend/.env is valid and active.",
            status_code=502,
            error_code="auth_failed",
        )
    if status_code == 404 or "not found" in low:
        return GeminiServiceError(
            f"Configured Gemini model ('{settings.gemini_model}') is unavailable for this API key. Set GEMINI_MODEL in backend/.env to a supported vision model.",
            status_code=502,
            error_code="model_not_found",
        )
    if "timeout" in low or "timed out" in low:
        return GeminiServiceError(
            "Gemini API request timed out. Please retry in a moment.",
            status_code=504,
            error_code="timeout",
        )
    # Never echo raw key or internal stack traces
    safe_summary = re.sub(r"AIza[0-9A-Za-z\-_]+", "[REDACTED]", raw_msg)[:220]
    return GeminiServiceError(
        f"Gemini AI request failed: {safe_summary}",
        status_code=502,
        error_code="api_error",
    )


def identify_perfume_with_gemini(
    validated_image: ValidatedImage,
    *,
    brand_hint: str | None = None,
    size_hint_ml: str | None = None,
    model_name: str | None = None,
) -> tuple[GeminiExtractionSchema, str]:
    """Call Google Gen AI SDK securely with server-side GEMINI_API_KEY."""
    api_key = settings.gemini_api_key.strip()
    if not api_key:
        raise GeminiServiceError(
            "GEMINI_API_KEY is not configured in backend/.env.",
            status_code=503,
            error_code="not_configured",
        )

    chosen_model = (model_name or settings.gemini_model or "gemini-2.5-flash").strip()
    prompt = _build_prompt(brand_hint, size_hint_ml)

    client = genai.Client(api_key=api_key)
    try:
        response = client.models.generate_content(
            model=chosen_model,
            contents=[
                types.Part.from_bytes(
                    data=validated_image.raw_bytes,
                    mime_type=validated_image.mime_type,
                ),
                prompt,
            ],
            config=types.GenerateContentConfig(
                temperature=0.1,
                response_mime_type="application/json",
                response_schema=GeminiExtractionSchema,
            ),
        )
    except genai_errors.APIError as exc:
        raise _classify_api_error(exc) from exc
    except Exception as exc:
        raise _classify_api_error(exc) from exc

    parsed_obj = getattr(response, "parsed", None)
    if isinstance(parsed_obj, GeminiExtractionSchema):
        result = parsed_obj
    else:
        raw_text = (getattr(response, "text", None) or "").strip()
        if not raw_text:
            raise GeminiServiceError(
                "Gemini returned an empty response for this image.",
                status_code=502,
                error_code="empty_response",
            )
        try:
            result = GeminiExtractionSchema.model_validate(json.loads(raw_text))
        except Exception as exc:
            raise GeminiServiceError(
                "Gemini response could not be parsed into the structured perfume schema.",
                status_code=502,
                error_code="parse_error",
            ) from exc

    # Enforce strict normalization & 'unknown' defaults
    normalized = GeminiExtractionSchema(
        is_perfume_image=bool(result.is_perfume_image),
        brand=_normalize_unknown(result.brand),
        name=_normalize_unknown(result.name),
        variant=_normalize_unknown(result.variant),
        concentration=_normalize_concentration(result.concentration),
        bottle_size_ml=(
            int(result.bottle_size_ml)
            if isinstance(result.bottle_size_ml, int) and 1 <= result.bottle_size_ml <= 2000
            else None
        ),
        bottle_size_label=_normalize_unknown(result.bottle_size_label),
        confidence=max(0.0, min(1.0, float(result.confidence))),
        rationale=(result.rationale or "").strip() or "No additional rationale provided.",
    )
    return normalized, chosen_model
