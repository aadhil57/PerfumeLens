export type ConcentrationVariant =
  | 'EDP'
  | 'EDT'
  | 'Parfum'
  | 'Extrait'
  | 'Cologne'
  | 'Body Mist'
  | 'Perfume Oil'

export type SyncSource = 'api' | 'local-draft'

export type IntegrationState =
  | 'connected'
  | 'disconnected'
  | 'requires-api-key'
  | 'requires-authorization'
  | 'planned-stage-2'

export interface UserProfile {
  id: string
  fullName: string
  email: string
  createdAt: string
}

export interface AuthResponse {
  accessToken: string
  tokenType: string
  user: UserProfile
}

export interface StoreSlot {
  slot: 1 | 2 | 3
  label: string
  url: string
  domain: string
  authorizationStatus: 'authorized' | 'awaiting-authorization' | 'unconfigured'
  lastCheckedAt: string | null
  notes?: string
  connectorKey?: string | null
  accessMethod?: string
}

export interface StoreOffer {
  storeSlot: 1 | 2 | 3
  storeLabel: string
  storeDomain: string
  price: number | null
  previousPrice?: number | null
  compareAtPrice?: number | null
  currency: string
  inStock: boolean | null
  productUrl: string | null
  sourceType: 'official-api' | 'affiliate-feed' | 'authorized-partner' | 'pending'
  verifiedAt: string | null
  sku?: string | null
  discountPercent?: number | null
  discountLabel?: string | null
  discountStartAt?: string | null
  discountEndAt?: string | null
  discountTimingLabel?: string
  priceDropped?: boolean
}

export interface PerfumeProduct {
  id: string
  brand: string
  name: string
  variant: ConcentrationVariant
  sizeMl: number
  imageUrl: string | null
  notes?: string[]
  gtin?: string | null
  category?: string
  offers: StoreOffer[]
  lowestPrice: number | null
  lowestCurrency: string
  lowestStoreSlot: 1 | 2 | 3 | null
  lastUpdatedAt: string | null
}

export interface PriceSnapshot {
  date: string
  store1Price: number | null
  store2Price: number | null
  store3Price: number | null
  lowestPrice: number | null
  currency: string
}

export interface IdentificationCandidate {
  perfumeId: string | null
  brand: string
  name: string
  variant: ConcentrationVariant
  sizeMl: number | null
  confidence: number
  rationale: string
}

export interface IdentifiedDetails {
  isPerfumeImage: boolean
  brand: string
  name: string
  variant: string
  concentration: string
  bottleSizeMl: number | null
  bottleSizeLabel: string
  confidence: number
  rationale: string
}

export interface IdentifiedCatalogueMatch {
  score: number
  matchReason: string
  product: PerfumeProduct
}

export interface IdentificationResponse {
  status: 'matched' | 'uncertain' | 'provider-not-configured'
  method?: 'gemini' | 'local-ocr-fallback' | 'local-ocr'
  provider: string | null
  model?: string | null
  fallbackUsed?: boolean
  fallbackReason?: string | null
  ocrText?: string | null
  detected?: IdentifiedDetails | null
  candidates: IdentificationCandidate[]
  matches?: IdentifiedCatalogueMatch[]
  rawMessage: string
}

export interface AlertRule {
  id: string
  perfumeQuery: string
  brand: string
  variant: ConcentrationVariant | 'Any'
  sizeMl: number | null
  condition: 'below-price' | 'percent-drop'
  targetValue: number
  currency: string
  notifyEmail: boolean
  notifyWebsite: boolean
  active: boolean
  createdAt: string
  syncSource: SyncSource
}

export interface AppNotification {
  id: string
  title: string
  message: string
  channel: 'website' | 'email'
  severity: 'price-drop' | 'system' | 'integration'
  read: boolean
  createdAt: string
  perfumeId?: string
}

export interface IntegrationRequirement {
  id: string
  name: string
  category: 'Core Backend' | 'AI Vision' | 'Retailer Data' | 'Database' | 'Notifications' | 'Security'
  description: string
  requiredAccess: string
  envVariables: string[]
  state: IntegrationState
  stage: 'Stage 1' | 'Stage 2'
  documentationHint: string
}
