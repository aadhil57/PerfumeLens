from __future__ import annotations

from ..currency import format_offer_timing
from ..models import AlertRule, AppNotification, PerfumeProduct, StoreOffer, StoreSlotConfig
from ..schemas import (
    AlertRuleOut,
    NotificationOut,
    PerfumeProductOut,
    StoreOfferOut,
    StoreSlotOut,
)


def serialize_store_slot(row: StoreSlotConfig) -> StoreSlotOut:
    return StoreSlotOut(
        slot=row.slot,
        label=row.label,
        url=row.url,
        domain=row.domain,
        authorizationStatus=row.authorization_status,
        lastCheckedAt=row.last_checked_at.isoformat() if row.last_checked_at else None,
        notes=row.notes or "",
        connectorKey=row.connector_key,
        accessMethod=row.access_method,
    )


def _source_type_for_frontend(raw: str) -> str:
    if raw == "public-shopify-json":
        return "official-api"
    if raw in ("official-api", "affiliate-feed", "authorized-partner", "pending"):
        return raw
    return "official-api"


def serialize_offer(offer: StoreOffer) -> StoreOfferOut:
    return StoreOfferOut(
        storeSlot=offer.store_slot,
        storeLabel=offer.store_label,
        storeDomain=offer.store_domain,
        price=offer.price,
        previousPrice=offer.previous_price,
        compareAtPrice=offer.compare_at_price,
        currency=offer.currency,
        inStock=offer.in_stock,
        productUrl=offer.product_url,
        sourceType=_source_type_for_frontend(offer.source_type),
        verifiedAt=offer.verified_at.isoformat() if offer.verified_at else None,
        sku=offer.sku,
        discountPercent=offer.discount_percent,
        discountLabel=offer.discount_label,
        discountStartAt=offer.discount_start_at.isoformat() if offer.discount_start_at else None,
        discountEndAt=offer.discount_end_at.isoformat() if offer.discount_end_at else None,
        discountTimingLabel=format_offer_timing(offer.discount_start_at, offer.discount_end_at),
        priceDropped=offer.price_dropped,
    )


def serialize_perfume(product: PerfumeProduct) -> PerfumeProductOut:
    offers = [serialize_offer(o) for o in product.offers]
    priced = [o for o in offers if o.price is not None and (o.inStock is not False)]
    if not priced:
        priced = [o for o in offers if o.price is not None]

    lowest = min(priced, key=lambda o: o.price if o.price is not None else float("inf"), default=None)

    return PerfumeProductOut(
        id=product.id,
        brand=product.brand,
        name=product.name,
        variant=product.variant,
        sizeMl=product.size_ml,
        imageUrl=product.image_url,
        notes=[],
        gtin=product.gtin,
        category=product.product_category,
        offers=offers,
        lowestPrice=lowest.price if lowest else None,
        lowestCurrency=lowest.currency if lowest else "AED",
        lowestStoreSlot=lowest.storeSlot if lowest else None,
        lastUpdatedAt=product.last_updated_at.isoformat() if product.last_updated_at else None,
    )


def serialize_alert(row: AlertRule) -> AlertRuleOut:
    return AlertRuleOut(
        id=row.id,
        perfumeQuery=row.perfume_query,
        brand=row.brand,
        variant=row.variant,
        sizeMl=row.size_ml,
        condition=row.condition,
        targetValue=row.target_value,
        currency=row.currency,
        notifyEmail=row.notify_email,
        notifyWebsite=row.notify_website,
        active=row.active,
        createdAt=row.created_at.isoformat(),
        syncSource="api",
    )


def serialize_notification(row: AppNotification) -> NotificationOut:
    return NotificationOut(
        id=row.id,
        title=row.title,
        message=row.message,
        channel=row.channel,
        severity=row.severity,
        read=row.read,
        createdAt=row.created_at.isoformat(),
        perfumeId=row.perfume_id,
    )
