from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .config import settings
from .database import Base, SessionLocal, engine
from .models import StoreSlotConfig
from .routers import alerts, auth, health, identify, perfumes, retailers, stores


def seed_initial_store_slots(db: Session) -> None:
    """Seed Slot 1 = Swiss Arabian UAE; keep Slots 2 and 3 intentionally empty."""
    defaults = [
        StoreSlotConfig(
            slot=1,
            label="Swiss Arabian UAE",
            url=settings.swiss_arabian_base_url,
            domain="uae.swissarabian.com",
            connector_key="swiss_arabian_uae",
            authorization_status="authorized",
            access_method="public-shopify-json",
            notes=(
                "Live robots.txt allows /products/ and /products.json; disallowed sale/cart/"
                "checkout paths are skipped. Formal API consent recommended for high-frequency "
                "commercial monitoring."
            ),
        ),
        StoreSlotConfig(
            slot=2,
            label="Website 2",
            url="",
            domain="",
            connector_key=None,
            authorization_status="unconfigured",
            access_method="none",
            notes="",
        ),
        StoreSlotConfig(
            slot=3,
            label="Website 3",
            url="",
            domain="",
            connector_key=None,
            authorization_status="unconfigured",
            access_method="none",
            notes="",
        ),
    ]
    for item in defaults:
        if db.get(StoreSlotConfig, item.slot) is None:
            db.add(item)
    db.commit()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    Base.metadata.create_all(bind=engine)
    with SessionLocal() as db:
        seed_initial_store_slots(db)
    yield


app = FastAPI(
    title=settings.app_name,
    version=settings.app_version,
    description=(
        "PerfumeLens Stage 2 FastAPI backend — SQLite price-history storage, multi-currency "
        "offers (AED default), robots-compliant Swiss Arabian UAE connector, and React API integration."
    ),
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

prefix = settings.api_prefix
app.include_router(health.router, prefix=prefix)
app.include_router(auth.router, prefix=prefix)
app.include_router(stores.router, prefix=prefix)
app.include_router(perfumes.router, prefix=prefix)
app.include_router(retailers.router, prefix=prefix)
app.include_router(identify.router, prefix=prefix)
app.include_router(alerts.router, prefix=prefix)


@app.get("/")
def root() -> dict[str, str]:
    return {
        "service": settings.app_name,
        "version": settings.app_version,
        "docs": "/docs",
        "apiBase": settings.api_prefix,
    }
