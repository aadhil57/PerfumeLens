from __future__ import annotations

import hashlib
import re
import uuid
from datetime import datetime, timezone

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..connectors.base import NormalizedOfferProduct
from ..models import (
    AlertRule,
    AppNotification,
    PerfumeProduct,
    PriceHistory,
    RetailerSyncLog,
    StoreOffer,
    StoreSlotConfig,
)


def _slugify(text: str) -> str:
    return re.sub(r"[^a-z0-9]+", "-", text.lower()).strip("-")


def build_match_key(item: NormalizedOfferProduct) -> str:
    """Strict match key enforcing Brand + Name + Concentration + Bottle Size (ml)."""
    size_token = f"{item.size_ml}ml" if item.size_ml > 0 else f"sku-{_slugify(item.sku or item.handle)}"
    raw = f"{_slugify(item.brand)}::{_slugify(item.name)}::{_slugify(item.variant)}::{size_token}"
    return raw[:255]


def build_product_id(match_key: str) -> str:
    digest = hashlib.sha256(match_key.encode("utf-8")).hexdigest()[:12]
    prefix = _slugify(match_key.split("::")[1] if "::" in match_key else match_key)[:28]
    return f"{prefix}-{digest}"


def _matches_alert(rule: AlertRule, perfume: PerfumeProduct, offer: StoreOffer) -> bool:
    if not rule.active:
        return False
    query_match = rule.perfume_query.strip().lower() in f"{perfume.brand} {perfume.name}".lower()
    if not query_match:
        return False
    if rule.brand.lower() not in ("any brand", "any", "") and rule.brand.lower() not in perfume.brand.lower():
        return False
    if rule.variant.lower() != "any" and rule.variant.lower() != perfume.variant.lower():
        return False
    if rule.size_ml and perfume.size_ml and rule.size_ml != perfume.size_ml:
        return False
    if rule.condition == "below-price":
        return offer.currency.upper() == rule.currency.upper() and offer.price <= rule.target_value
    if rule.condition == "percent-drop" and offer.previous_price and offer.previous_price > offer.price:
        drop_pct = ((offer.previous_price - offer.price) / offer.previous_price) * 100
        return drop_pct >= rule.target_value
    return False


def ingest_normalized_products(
    db: Session,
    *,
    slot_config: StoreSlotConfig,
    retailer_key: str,
    mode: str,
    items: list[NormalizedOfferProduct],
    access_summary: str,
) -> tuple[RetailerSyncLog, int]:
    """Upsert imported retailer products, record timestamped price history, detect real drops."""
    now = datetime.now(timezone.utc)
    log = RetailerSyncLog(
        store_slot=slot_config.slot,
        retailer_key=retailer_key,
        mode=mode,
        status="running",
        products_fetched=len(items),
        products_imported=0,
        price_drops_detected=0,
        access_summary=access_summary,
        started_at=now,
    )
    db.add(log)
    db.flush()

    active_rules = list(db.scalars(select(AlertRule).where(AlertRule.active.is_(True))))
    discounts_found = 0
    drops_detected = 0
    imported_count = 0

    for item in items:
        match_key = build_match_key(item)
        perfume = db.scalar(select(PerfumeProduct).where(PerfumeProduct.match_key == match_key))
        if perfume is None:
            perfume = PerfumeProduct(
                id=build_product_id(match_key),
                match_key=match_key,
                brand=item.brand,
                name=item.name,
                variant=item.variant,
                size_ml=item.size_ml,
                image_url=item.image_url,
                product_category=item.category,
                description_excerpt=item.description_excerpt,
                gtin=item.gtin,
                last_updated_at=now,
            )
            db.add(perfume)
            db.flush()
        else:
            if item.image_url and not perfume.image_url:
                perfume.image_url = item.image_url
            if item.description_excerpt and not perfume.description_excerpt:
                perfume.description_excerpt = item.description_excerpt
            perfume.product_category = item.category
            perfume.last_updated_at = now

        existing_offer = db.scalar(
            select(StoreOffer).where(
                StoreOffer.perfume_id == perfume.id,
                StoreOffer.store_slot == slot_config.slot,
                StoreOffer.external_variant_id == item.external_variant_id,
            )
        )

        previous_price: float | None = None
        price_dropped = False

        if existing_offer is None:
            offer = StoreOffer(
                perfume_id=perfume.id,
                store_slot=slot_config.slot,
                external_product_id=item.external_product_id,
                external_variant_id=item.external_variant_id,
                sku=item.sku,
                store_label=slot_config.label,
                store_domain=slot_config.domain,
                product_url=item.product_url,
                price=item.price,
                previous_price=None,
                compare_at_price=item.compare_at_price,
                currency=item.currency,
                in_stock=item.in_stock,
                discount_percent=item.discount_percent,
                discount_label=item.discount_label,
                discount_start_at=item.discount_start_at,
                discount_end_at=item.discount_end_at,
                price_dropped=False,
                source_type=item.source_type,
                verified_at=now,
            )
            db.add(offer)
            should_record_history = True
        else:
            previous_price = existing_offer.price
            if item.price < existing_offer.price:
                price_dropped = True
                drops_detected += 1
                existing_offer.previous_price = previous_price
            elif item.price != existing_offer.price:
                existing_offer.previous_price = previous_price

            should_record_history = True  # Always record timestamped snapshot per sync run
            existing_offer.price = item.price
            existing_offer.compare_at_price = item.compare_at_price
            existing_offer.currency = item.currency
            existing_offer.in_stock = item.in_stock
            existing_offer.discount_percent = item.discount_percent
            existing_offer.discount_label = item.discount_label
            existing_offer.discount_start_at = item.discount_start_at
            existing_offer.discount_end_at = item.discount_end_at
            existing_offer.price_dropped = price_dropped
            existing_offer.product_url = item.product_url
            existing_offer.sku = item.sku
            existing_offer.source_type = item.source_type
            existing_offer.verified_at = now
            offer = existing_offer

        if item.discount_label or (item.compare_at_price and item.compare_at_price > item.price):
            discounts_found += 1

        if should_record_history:
            db.add(
                PriceHistory(
                    perfume_id=perfume.id,
                    store_slot=slot_config.slot,
                    price=item.price,
                    compare_at_price=item.compare_at_price,
                    currency=item.currency,
                    in_stock=item.in_stock,
                    discount_label=item.discount_label,
                    discount_start_at=item.discount_start_at,
                    discount_end_at=item.discount_end_at,
                    recorded_at=now,
                )
            )

        # Evaluate real alert rules & generate website notifications
        if price_dropped:
            db.add(
                AppNotification(
                    id=f"drop-{uuid.uuid4().hex[:12]}",
                    title=f"Price drop detected: {perfume.name}",
                    message=(
                        f"{slot_config.label} lowered {perfume.brand} {perfume.name} from "
                        f"{item.currency} {previous_price:.2f} to {item.currency} {item.price:.2f}."
                    ),
                    channel="website",
                    severity="price-drop",
                    read=False,
                    perfume_id=perfume.id,
                    created_at=now,
                )
            )

        for rule in active_rules:
            if _matches_alert(rule, perfume, offer):
                db.add(
                    AppNotification(
                        id=f"alert-{uuid.uuid4().hex[:12]}",
                        title=f"Alert matched: {perfume.name}",
                        message=(
                            f"{perfume.brand} {perfume.name} is {item.currency} {item.price:.2f} "
                            f"at {slot_config.label} (matches rule '{rule.perfume_query}')."
                        ),
                        channel="website",
                        severity="price-drop",
                        read=False,
                        perfume_id=perfume.id,
                        created_at=now,
                    )
                )

        imported_count += 1

    slot_config.last_checked_at = now
    slot_config.robots_checked_at = now

    log.status = "success"
    log.products_imported = imported_count
    log.price_drops_detected = drops_detected
    log.finished_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(log)
    return log, discounts_found
