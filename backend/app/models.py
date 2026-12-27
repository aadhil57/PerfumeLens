from __future__ import annotations

from datetime import datetime, timezone

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[str] = mapped_column(String(64), primary_key=True)
    full_name: Mapped[str] = mapped_column(String(120), nullable=False)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True, nullable=False)
    password_hash: Mapped[str] = mapped_column(String(255), nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class StoreSlotConfig(Base):
    __tablename__ = "store_slots"

    slot: Mapped[int] = mapped_column(Integer, primary_key=True)  # 1, 2, or 3
    label: Mapped[str] = mapped_column(String(100), nullable=False)
    url: Mapped[str] = mapped_column(String(500), default="", nullable=False)
    domain: Mapped[str] = mapped_column(String(255), default="", index=True, nullable=False)
    connector_key: Mapped[str | None] = mapped_column(String(100), nullable=True)
    authorization_status: Mapped[str] = mapped_column(
        String(40), default="unconfigured", nullable=False
    )  # authorized | awaiting-authorization | unconfigured
    access_method: Mapped[str] = mapped_column(
        String(100), default="none", nullable=False
    )  # public-shopify-json | official-api | affiliate-feed | none
    robots_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    last_checked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    notes: Mapped[str] = mapped_column(Text, default="", nullable=False)


class PerfumeProduct(Base):
    __tablename__ = "perfume_products"
    __table_args__ = (
        UniqueConstraint("match_key", name="uq_perfume_match_key"),
    )

    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    match_key: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    brand: Mapped[str] = mapped_column(String(120), index=True, nullable=False)
    name: Mapped[str] = mapped_column(String(255), index=True, nullable=False)
    variant: Mapped[str] = mapped_column(String(50), index=True, nullable=False)
    size_ml: Mapped[int] = mapped_column(Integer, default=0, index=True, nullable=False)
    image_url: Mapped[str | None] = mapped_column(String(1000), nullable=True)
    product_category: Mapped[str] = mapped_column(String(120), default="Fragrance", nullable=False)
    description_excerpt: Mapped[str] = mapped_column(Text, default="", nullable=False)
    gtin: Mapped[str | None] = mapped_column(String(64), nullable=True)
    last_updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    offers: Mapped[list["StoreOffer"]] = relationship(
        back_populates="perfume", cascade="all, delete-orphan"
    )
    history: Mapped[list["PriceHistory"]] = relationship(
        back_populates="perfume", cascade="all, delete-orphan"
    )


class StoreOffer(Base):
    __tablename__ = "store_offers"
    __table_args__ = (
        UniqueConstraint("perfume_id", "store_slot", "external_variant_id", name="uq_offer_variant_slot"),
    )

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    perfume_id: Mapped[str] = mapped_column(
        String(100), ForeignKey("perfume_products.id", ondelete="CASCADE"), index=True, nullable=False
    )
    store_slot: Mapped[int] = mapped_column(
        Integer, ForeignKey("store_slots.slot"), index=True, nullable=False
    )
    external_product_id: Mapped[str] = mapped_column(String(100), nullable=False)
    external_variant_id: Mapped[str] = mapped_column(String(100), default="default", nullable=False)
    sku: Mapped[str | None] = mapped_column(String(100), nullable=True)
    store_label: Mapped[str] = mapped_column(String(100), nullable=False)
    store_domain: Mapped[str] = mapped_column(String(255), nullable=False)
    product_url: Mapped[str] = mapped_column(String(1000), nullable=False)
    price: Mapped[float] = mapped_column(Float, nullable=False)
    previous_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    compare_at_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    currency: Mapped[str] = mapped_column(String(10), default="AED", nullable=False)
    in_stock: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    discount_percent: Mapped[float | None] = mapped_column(Float, nullable=True)
    discount_label: Mapped[str | None] = mapped_column(String(160), nullable=True)
    discount_start_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    discount_end_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    price_dropped: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    source_type: Mapped[str] = mapped_column(String(50), default="official-api", nullable=False)
    verified_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)

    perfume: Mapped["PerfumeProduct"] = relationship(back_populates="offers")


class PriceHistory(Base):
    __tablename__ = "price_history"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    perfume_id: Mapped[str] = mapped_column(
        String(100), ForeignKey("perfume_products.id", ondelete="CASCADE"), index=True, nullable=False
    )
    store_slot: Mapped[int] = mapped_column(Integer, index=True, nullable=False)
    price: Mapped[float] = mapped_column(Float, nullable=False)
    compare_at_price: Mapped[float | None] = mapped_column(Float, nullable=True)
    currency: Mapped[str] = mapped_column(String(10), default="AED", nullable=False)
    in_stock: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    discount_label: Mapped[str | None] = mapped_column(String(160), nullable=True)
    discount_start_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    discount_end_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, index=True, nullable=False)

    perfume: Mapped["PerfumeProduct"] = relationship(back_populates="history")


class AlertRule(Base):
    __tablename__ = "alert_rules"

    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    perfume_query: Mapped[str] = mapped_column(String(200), nullable=False)
    brand: Mapped[str] = mapped_column(String(120), default="Any Brand", nullable=False)
    variant: Mapped[str] = mapped_column(String(50), default="Any", nullable=False)
    size_ml: Mapped[int | None] = mapped_column(Integer, nullable=True)
    condition: Mapped[str] = mapped_column(String(30), nullable=False)  # below-price | percent-drop
    target_value: Mapped[float] = mapped_column(Float, nullable=False)
    currency: Mapped[str] = mapped_column(String(10), default="AED", nullable=False)
    notify_email: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    notify_website: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    active: Mapped[bool] = mapped_column(Boolean, default=True, nullable=False)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class AppNotification(Base):
    __tablename__ = "notifications"

    id: Mapped[str] = mapped_column(String(100), primary_key=True)
    title: Mapped[str] = mapped_column(String(200), nullable=False)
    message: Mapped[str] = mapped_column(Text, nullable=False)
    channel: Mapped[str] = mapped_column(String(20), default="website", nullable=False)
    severity: Mapped[str] = mapped_column(String(30), default="system", nullable=False)
    read: Mapped[bool] = mapped_column(Boolean, default=False, nullable=False)
    perfume_id: Mapped[str | None] = mapped_column(String(100), nullable=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)


class RetailerSyncLog(Base):
    __tablename__ = "retailer_sync_logs"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    store_slot: Mapped[int] = mapped_column(Integer, nullable=False)
    retailer_key: Mapped[str] = mapped_column(String(100), nullable=False)
    mode: Mapped[str] = mapped_column(String(40), nullable=False)  # single-product | full-catalogue
    status: Mapped[str] = mapped_column(String(30), nullable=False)  # success | partial | blocked | error
    products_fetched: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    products_imported: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    price_drops_detected: Mapped[int] = mapped_column(Integer, default=0, nullable=False)
    access_summary: Mapped[str] = mapped_column(Text, default="", nullable=False)
    error_message: Mapped[str | None] = mapped_column(Text, nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, nullable=False)
    finished_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
