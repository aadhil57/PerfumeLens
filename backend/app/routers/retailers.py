from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..connectors.registry import get_swiss_arabian_connector
from ..database import get_db
from ..models import RetailerSyncLog, StoreSlotConfig
from ..schemas import RetailerSyncLogOut, SyncResultOut
from ..services.ingestion import ingest_normalized_products

router = APIRouter(prefix="/retailers", tags=["Retailer Connectors"])


def _ensure_swiss_slot(db: Session) -> StoreSlotConfig:
    slot = db.get(StoreSlotConfig, 1)
    if slot is None:
        slot = StoreSlotConfig(
            slot=1,
            label="Swiss Arabian UAE",
            url=settings.swiss_arabian_base_url,
            domain="uae.swissarabian.com",
            connector_key="swiss_arabian_uae",
            authorization_status="authorized",
            access_method="public-shopify-json",
            notes=(
                "Live robots.txt allows /products/ and /products.json; disallowed sale/cart/"
                "checkout paths are skipped. Formal API approval recommended for production."
            ),
        )
        db.add(slot)
        db.commit()
        db.refresh(slot)
    return slot


@router.get("/swiss-arabian/access-check")
async def check_swiss_arabian_access() -> dict[str, object]:
    connector = get_swiss_arabian_connector()
    check = await connector.verify_access()
    return {
        "retailerKey": connector.key,
        "domain": connector.domain,
        "allowed": check.allowed,
        "accessMethod": check.access_method,
        "robotsUrl": check.robots_url,
        "summary": check.summary,
    }


@router.post("/swiss-arabian/sync-test", response_model=SyncResultOut)
async def sync_swiss_arabian_test_product(
    product_url: str = Query(default=settings.swiss_arabian_test_url),
    db: Session = Depends(get_db),
) -> SyncResultOut:
    connector = get_swiss_arabian_connector()
    slot = _ensure_swiss_slot(db)

    access = await connector.verify_access()
    if not access.allowed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=access.summary)

    try:
        items = await connector.fetch_single_product(product_url)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to fetch test product from Swiss Arabian UAE: {exc}",
        ) from exc

    log, discounts_found = ingest_normalized_products(
        db,
        slot_config=slot,
        retailer_key=connector.key,
        mode="single-product",
        items=items,
        access_summary=access.summary,
    )
    return SyncResultOut(
        retailerKey=connector.key,
        storeSlot=slot.slot,
        mode="single-product",
        status=log.status,
        robotsAllowed=access.allowed,
        accessMethod=access.access_method,
        productsFetched=log.products_fetched,
        productsImported=log.products_imported,
        priceDropsDetected=log.price_drops_detected,
        discountsFound=discounts_found,
        message=f"Imported {log.products_imported} offer(s) from {product_url}.",
        syncLogId=log.id,
    )


@router.post("/swiss-arabian/sync-catalogue", response_model=SyncResultOut)
async def sync_swiss_arabian_catalogue(
    max_pages: int = Query(default=10, ge=1, le=20),
    db: Session = Depends(get_db),
) -> SyncResultOut:
    connector = get_swiss_arabian_connector()
    slot = _ensure_swiss_slot(db)

    access = await connector.verify_access()
    if not access.allowed:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=access.summary)

    try:
        items = await connector.fetch_catalogue(max_pages=max_pages)
    except PermissionError as exc:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_502_BAD_GATEWAY,
            detail=f"Failed to fetch Swiss Arabian UAE catalogue: {exc}",
        ) from exc

    log, discounts_found = ingest_normalized_products(
        db,
        slot_config=slot,
        retailer_key=connector.key,
        mode="full-catalogue",
        items=items,
        access_summary=access.summary,
    )
    return SyncResultOut(
        retailerKey=connector.key,
        storeSlot=slot.slot,
        mode="full-catalogue",
        status=log.status,
        robotsAllowed=access.allowed,
        accessMethod=access.access_method,
        productsFetched=log.products_fetched,
        productsImported=log.products_imported,
        priceDropsDetected=log.price_drops_detected,
        discountsFound=discounts_found,
        message=(
            f"Imported {log.products_imported} perfume and perfume oil offer(s) from "
            "Swiss Arabian UAE (robots.txt verified; disallowed paths skipped)."
        ),
        syncLogId=log.id,
    )


@router.get("/sync-logs", response_model=list[RetailerSyncLogOut])
def list_sync_logs(
    limit: int = Query(default=20, ge=1, le=100),
    db: Session = Depends(get_db),
) -> list[RetailerSyncLogOut]:
    rows = list(
        db.scalars(
            select(RetailerSyncLog).order_by(RetailerSyncLog.started_at.desc()).limit(limit)
        ).all()
    )
    return [
        RetailerSyncLogOut(
            id=row.id,
            storeSlot=row.store_slot,
            retailerKey=row.retailer_key,
            mode=row.mode,
            status=row.status,
            productsFetched=row.products_fetched,
            productsImported=row.products_imported,
            priceDropsDetected=row.price_drops_detected,
            accessSummary=row.access_summary,
            errorMessage=row.error_message,
            startedAt=row.started_at.isoformat(),
            finishedAt=row.finished_at.isoformat() if row.finished_at else None,
        )
        for row in rows
    ]
