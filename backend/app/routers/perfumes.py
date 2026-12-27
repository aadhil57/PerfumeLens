from __future__ import annotations

from collections import defaultdict
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_, select
from sqlalchemy.orm import Session, selectinload

from ..database import get_db
from ..models import PerfumeProduct, PriceHistory
from ..schemas import PerfumeProductOut, PriceSnapshotOut
from ..services.serializer import serialize_perfume

router = APIRouter(tags=["Perfumes & Comparison"])


@router.get("/perfumes", response_model=list[PerfumeProductOut])
def list_perfumes(
    q: str | None = Query(default=None),
    brand: str | None = Query(default=None),
    variant: str | None = Query(default=None),
    size_ml: int | None = Query(default=None),
    sort: str = Query(default="lowest"),
    db: Session = Depends(get_db),
) -> list[PerfumeProductOut]:
    stmt = select(PerfumeProduct).options(selectinload(PerfumeProduct.offers))
    if q and q.strip():
        pattern = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                PerfumeProduct.name.ilike(pattern),
                PerfumeProduct.brand.ilike(pattern),
                PerfumeProduct.variant.ilike(pattern),
                PerfumeProduct.product_category.ilike(pattern),
            )
        )
    if brand and brand.strip() and brand.lower() != "all":
        stmt = stmt.where(PerfumeProduct.brand.ilike(f"%{brand.strip()}%"))
    if variant and variant.strip() and variant.lower() != "all":
        stmt = stmt.where(PerfumeProduct.variant.ilike(variant.strip()))
    if size_ml is not None and size_ml > 0:
        stmt = stmt.where(PerfumeProduct.size_ml == size_ml)

    products = [serialize_perfume(p) for p in db.scalars(stmt).all()]

    if sort == "alpha":
        products.sort(key=lambda item: (item.brand.lower(), item.name.lower()))
    elif sort == "recent":
        products.sort(key=lambda item: item.lastUpdatedAt or "", reverse=True)
    else:
        products.sort(
            key=lambda item: item.lowestPrice if item.lowestPrice is not None else float("inf")
        )
    return products


@router.get("/compare", response_model=list[PerfumeProductOut])
def compare_perfumes(
    brand: str | None = Query(default=None),
    variant: str | None = Query(default=None),
    size_ml: int | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[PerfumeProductOut]:
    return list_perfumes(q=None, brand=brand, variant=variant, size_ml=size_ml, sort="lowest", db=db)


@router.get("/perfumes/{perfume_id}", response_model=PerfumeProductOut)
def get_perfume(perfume_id: str, db: Session = Depends(get_db)) -> PerfumeProductOut:
    stmt = (
        select(PerfumeProduct)
        .options(selectinload(PerfumeProduct.offers))
        .where(PerfumeProduct.id == perfume_id)
    )
    product = db.scalar(stmt)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Perfume not found.")
    return serialize_perfume(product)


@router.get("/perfumes/{perfume_id}/history", response_model=list[PriceSnapshotOut])
def get_price_history(
    perfume_id: str,
    range_key: str = Query(default="90D", alias="range"),
    db: Session = Depends(get_db),
) -> list[PriceSnapshotOut]:
    product = db.get(PerfumeProduct, perfume_id)
    if not product:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Perfume not found.")

    now = datetime.now(timezone.utc)
    cutoff: datetime | None = None
    rk = range_key.upper()
    if rk == "30D":
        cutoff = now - timedelta(days=30)
    elif rk == "90D":
        cutoff = now - timedelta(days=90)
    elif rk == "1Y":
        cutoff = now - timedelta(days=365)

    stmt = (
        select(PriceHistory)
        .where(PriceHistory.perfume_id == perfume_id)
        .order_by(PriceHistory.recorded_at.asc())
    )
    if cutoff is not None:
        stmt = stmt.where(PriceHistory.recorded_at >= cutoff)

    rows = list(db.scalars(stmt).all())
    if not rows:
        return []

    # Bucket by exact ISO timestamp minute so multiple syncs on the same day all appear cleanly
    buckets: dict[str, dict[int, float]] = defaultdict(dict)
    currencies: dict[str, str] = {}
    for row in rows:
        label = row.recorded_at.strftime("%Y-%m-%d %H:%M")
        buckets[label][row.store_slot] = row.price
        currencies[label] = row.currency

    snapshots: list[PriceSnapshotOut] = []
    for label in sorted(buckets.keys()):
        slots = buckets[label]
        prices = [v for v in slots.values() if v is not None]
        snapshots.append(
            PriceSnapshotOut(
                date=label,
                store1Price=slots.get(1),
                store2Price=slots.get(2),
                store3Price=slots.get(3),
                lowestPrice=min(prices) if prices else None,
                currency=currencies[label],
            )
        )
    return snapshots
