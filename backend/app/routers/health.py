from __future__ import annotations

from fastapi import APIRouter, Depends
from sqlalchemy import func, select, text
from sqlalchemy.orm import Session

from ..config import settings
from ..currency import SUPPORTED_CURRENCIES
from ..database import get_db
from ..models import PerfumeProduct, StoreSlotConfig
from ..schemas import IntegrationStatusOut

router = APIRouter(tags=["Health & Integrations"])


@router.get("/health")
def health_check(db: Session = Depends(get_db)) -> dict[str, object]:
    db.execute(text("SELECT 1"))
    product_count = db.scalar(select(func.count(PerfumeProduct.id))) or 0
    return {
        "status": "ok",
        "service": settings.app_name,
        "version": settings.app_version,
        "database": "sqlite" if settings.database_url.startswith("sqlite") else "postgresql",
        "baseCurrency": settings.base_currency,
        "supportedCurrencies": list(SUPPORTED_CURRENCIES.keys()),
        "productsIndexed": product_count,
    }


@router.get("/integrations/status", response_model=list[IntegrationStatusOut])
def integrations_status(db: Session = Depends(get_db)) -> list[IntegrationStatusOut]:
    slot1 = db.get(StoreSlotConfig, 1)
    swiss_connected = bool(slot1 and slot1.domain == "uae.swissarabian.com" and slot1.last_checked_at)
    vision_key_present = bool(settings.gemini_api_key or settings.openai_api_key)
    email_configured = bool(settings.smtp_host)

    return [
        IntegrationStatusOut(
            id="fastapi-backend",
            name="Python FastAPI Backend",
            state="connected",
            detail=f"Running {settings.app_name} v{settings.app_version} on SQLite.",
            requiredAction="None — active.",
        ),
        IntegrationStatusOut(
            id="swiss-arabian-uae",
            name="Swiss Arabian UAE (Website 1)",
            state="connected" if swiss_connected else "requires-authorization",
            detail=(
                "Live robots.txt allows /products/ and /products.json; disallowed sale/cart/"
                "checkout paths are skipped. Formal written API approval is recommended for "
                "high-frequency commercial monitoring."
            ),
            requiredAction=(
                "Synced via public Shopify JSON. Request official API/partner consent before "
                "large-scale production polling."
            ),
        ),
        IntegrationStatusOut(
            id="vision-ai",
            name="Vision AI Perfume Recognition",
            state="connected" if vision_key_present else "requires-api-key",
            detail=(
                f"Provider configured: {settings.vision_ai_provider} (model: {settings.gemini_model})."
                if vision_key_present
                else "No GEMINI_API_KEY or OPENAI_API_KEY set in backend/.env."
            ),
            requiredAction=(
                "None — server-side Gemini Vision key active."
                if vision_key_present
                else "Add GEMINI_API_KEY or OPENAI_API_KEY to backend/.env."
            ),
        ),
        IntegrationStatusOut(
            id="email-provider",
            name="Email Notification Delivery",
            state="connected" if email_configured else "requires-api-key",
            detail=(
                f"SMTP configured: {settings.smtp_host}."
                if email_configured
                else "No SMTP credentials configured yet; website notifications work locally."
            ),
            requiredAction="Add SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD to backend/.env.",
        ),
    ]
