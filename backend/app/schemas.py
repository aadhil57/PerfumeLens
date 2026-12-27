from __future__ import annotations

from pydantic import BaseModel, ConfigDict, Field


class UserProfileOut(BaseModel):
    model_config = ConfigDict(populate_by_name=True)

    id: str
    fullName: str
    email: str
    createdAt: str


class AuthRegisterIn(BaseModel):
    fullName: str = Field(min_length=2, max_length=120)
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=8, max_length=128)


class AuthLoginIn(BaseModel):
    email: str = Field(min_length=5, max_length=255)
    password: str = Field(min_length=1, max_length=128)


class AuthResponseOut(BaseModel):
    accessToken: str
    tokenType: str = "bearer"
    user: UserProfileOut


class StoreSlotOut(BaseModel):
    slot: int
    label: str
    url: str
    domain: str
    authorizationStatus: str
    lastCheckedAt: str | None = None
    notes: str = ""
    connectorKey: str | None = None
    accessMethod: str = "none"


class StoreSlotIn(BaseModel):
    slot: int = Field(ge=1, le=3)
    label: str = Field(default="", max_length=100)
    url: str = Field(default="", max_length=500)
    domain: str = Field(default="", max_length=255)


class StoresSaveIn(BaseModel):
    stores: list[StoreSlotIn]


class StoreUrlValidationIn(BaseModel):
    url: str


class StoreUrlValidationOut(BaseModel):
    valid: bool
    normalizedUrl: str
    domain: str
    recognizedConnector: str | None = None
    accessStatus: str
    message: str


class StoreOfferOut(BaseModel):
    storeSlot: int
    storeLabel: str
    storeDomain: str
    price: float | None = None
    previousPrice: float | None = None
    compareAtPrice: float | None = None
    currency: str
    inStock: bool | None = None
    productUrl: str | None = None
    sourceType: str
    verifiedAt: str | None = None
    sku: str | None = None
    discountPercent: float | None = None
    discountLabel: str | None = None
    discountStartAt: str | None = None
    discountEndAt: str | None = None
    discountTimingLabel: str = "Not announced"
    priceDropped: bool = False


class PerfumeProductOut(BaseModel):
    id: str
    brand: str
    name: str
    variant: str
    sizeMl: int
    imageUrl: str | None = None
    notes: list[str] = Field(default_factory=list)
    gtin: str | None = None
    category: str = "Fragrance"
    offers: list[StoreOfferOut] = Field(default_factory=list)
    lowestPrice: float | None = None
    lowestCurrency: str = "AED"
    lowestStoreSlot: int | None = None
    lastUpdatedAt: str | None = None


class PriceSnapshotOut(BaseModel):
    date: str
    store1Price: float | None = None
    store2Price: float | None = None
    store3Price: float | None = None
    lowestPrice: float | None = None
    currency: str


class AlertRuleIn(BaseModel):
    perfumeQuery: str = Field(min_length=1, max_length=200)
    brand: str = "Any Brand"
    variant: str = "Any"
    sizeMl: int | None = None
    condition: str = Field(pattern="^(below-price|percent-drop)$")
    targetValue: float = Field(gt=0)
    currency: str = "AED"
    notifyEmail: bool = True
    notifyWebsite: bool = True
    active: bool = True


class AlertRuleOut(AlertRuleIn):
    id: str
    createdAt: str
    syncSource: str = "api"


class NotificationOut(BaseModel):
    id: str
    title: str
    message: str
    channel: str
    severity: str
    read: bool
    createdAt: str
    perfumeId: str | None = None


class SyncResultOut(BaseModel):
    retailerKey: str
    storeSlot: int
    mode: str
    status: str
    robotsAllowed: bool
    accessMethod: str
    productsFetched: int
    productsImported: int
    priceDropsDetected: int
    discountsFound: int
    message: str
    syncLogId: int | None = None


class RetailerSyncLogOut(BaseModel):
    id: int
    storeSlot: int
    retailerKey: str
    mode: str
    status: str
    productsFetched: int
    productsImported: int
    priceDropsDetected: int
    accessSummary: str
    errorMessage: str | None = None
    startedAt: str
    finishedAt: str | None = None


class IntegrationStatusOut(BaseModel):
    id: str
    name: str
    state: str
    detail: str
    requiredAction: str
