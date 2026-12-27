from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..connectors.registry import get_connector_for_domain
from ..database import get_db
from ..models import StoreSlotConfig
from ..schemas import (
    StoreSlotOut,
    StoresSaveIn,
    StoreUrlValidationIn,
    StoreUrlValidationOut,
)
from ..security import validate_public_store_url
from ..services.serializer import serialize_store_slot

router = APIRouter(prefix="/stores", tags=["Shopping Websites"])


@router.get("", response_model=list[StoreSlotOut])
def list_stores(db: Session = Depends(get_db)) -> list[StoreSlotOut]:
    rows = list(db.scalars(select(StoreSlotConfig).order_by(StoreSlotConfig.slot.asc())))
    return [serialize_store_slot(row) for row in rows]


@router.post("/validate-url", response_model=StoreUrlValidationOut)
async def validate_store_url_endpoint(payload: StoreUrlValidationIn) -> StoreUrlValidationOut:
    valid, normalized, domain, error = validate_public_store_url(payload.url)
    if not valid:
        return StoreUrlValidationOut(
            valid=False,
            normalizedUrl="",
            domain="",
            recognizedConnector=None,
            accessStatus="invalid",
            message=error or "Invalid URL.",
        )

    connector = get_connector_for_domain(domain)
    if connector is not None:
        check = await connector.verify_access()
        return StoreUrlValidationOut(
            valid=True,
            normalizedUrl=normalized,
            domain=domain,
            recognizedConnector=connector.key,
            accessStatus="authorized" if check.allowed else "blocked",
            message=check.summary,
        )

    return StoreUrlValidationOut(
        valid=True,
        normalizedUrl=normalized,
        domain=domain,
        recognizedConnector=None,
        accessStatus="awaiting-authorization",
        message=(
            f"{domain} passed security and URL validation. Automated monitoring requires a "
            "dedicated retailer connector plus authorized API, affiliate feed, or robots-compliant "
            "catalogue access."
        ),
    )


@router.put("", response_model=list[StoreSlotOut])
def save_stores(payload: StoresSaveIn, db: Session = Depends(get_db)) -> list[StoreSlotOut]:
    seen_domains: dict[str, int] = {}
    for item in payload.stores:
        if item.slot not in (1, 2, 3):
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Slot must be 1, 2, or 3.")
        row = db.get(StoreSlotConfig, item.slot)
        if not row:
            row = StoreSlotConfig(slot=item.slot, label=f"Website {item.slot}")
            db.add(row)

        if not item.url.strip():
            row.label = item.label.strip() or f"Website {item.slot}"
            row.url = ""
            row.domain = ""
            row.connector_key = None
            row.authorization_status = "unconfigured"
            row.access_method = "none"
            row.notes = ""
            continue

        valid, normalized, domain, error = validate_public_store_url(item.url)
        if not valid:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Website {item.slot}: {error}",
            )

        if domain in seen_domains:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"{domain} is duplicated across Website {seen_domains[domain]} and Website {item.slot}.",
            )
        seen_domains[domain] = item.slot

        connector = get_connector_for_domain(domain)
        row.label = item.label.strip() or (connector.display_name if connector else domain)
        row.url = normalized
        row.domain = domain
        if connector is not None:
            row.connector_key = connector.key
            row.authorization_status = "authorized"
            row.access_method = "public-shopify-json"
            row.notes = (
                "Supported connector active (respects live robots.txt; formal API consent "
                "recommended for high-frequency commercial monitoring)."
            )
        else:
            row.connector_key = None
            row.authorization_status = "awaiting-authorization"
            row.access_method = "none"
            row.notes = (
                "URL validated safely. Add an official API/affiliate feed or request a connector "
                "before automated price checks begin."
            )

    db.commit()
    rows = list(db.scalars(select(StoreSlotConfig).order_by(StoreSlotConfig.slot.asc())))
    return [serialize_store_slot(row) for row in rows]


@router.delete("/{slot}", response_model=StoreSlotOut)
def clear_store(slot: int, db: Session = Depends(get_db)) -> StoreSlotOut:
    if slot not in (1, 2, 3):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Slot must be 1, 2, or 3.")
    row = db.get(StoreSlotConfig, slot)
    if not row:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Store slot not found.")
    row.label = f"Website {slot}"
    row.url = ""
    row.domain = ""
    row.connector_key = None
    row.authorization_status = "unconfigured"
    row.access_method = "none"
    row.notes = ""
    db.commit()
    db.refresh(row)
    return serialize_store_slot(row)
