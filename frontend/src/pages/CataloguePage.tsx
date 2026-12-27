import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search, SlidersHorizontal, Camera, Globe, ArrowRight, RefreshCw } from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { StatusBadge } from '../components/StatusBadge'
import { formatCurrency, formatRelativeDate } from '../lib/validators'
import type { ConcentrationVariant } from '../types/perfume'

const VARIANTS: Array<ConcentrationVariant | 'All'> = [
  'All',
  'Perfume Oil',
  'EDP',
  'EDT',
  'Parfum',
  'Extrait',
  'Cologne',
  'Body Mist',
]
const SIZES = ['All', '0', '12', '15', '30', '50', '75', '100', '200']

export function CataloguePage() {
  const { perfumes, perfumesLoading, refreshPerfumes, stores, backendStatus } = useApp()
  const [search, setSearch] = useState('')
  const [variant, setVariant] = useState<string>('All')
  const [sizeMl, setSizeMl] = useState<string>('All')
  const [sort, setSort] = useState<'lowest' | 'recent' | 'alpha'>('lowest')

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    const list = perfumes.filter((item) => {
      if (variant !== 'All' && item.variant !== variant) return false
      if (sizeMl !== 'All' && String(item.sizeMl) !== sizeMl) return false
      if (q && !`${item.brand} ${item.name} ${item.variant}`.toLowerCase().includes(q)) {
        return false
      }
      return true
    })

    return [...list].sort((a, b) => {
      if (sort === 'alpha') return `${a.brand} ${a.name}`.localeCompare(`${b.brand} ${b.name}`)
      if (sort === 'recent') {
        return (b.lastUpdatedAt || '').localeCompare(a.lastUpdatedAt || '')
      }
      return (a.lowestPrice ?? Number.POSITIVE_INFINITY) - (b.lowestPrice ?? Number.POSITIVE_INFINITY)
    })
  }, [perfumes, search, variant, sizeMl, sort])

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-8 py-12">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 pb-8 border-b border-[#E8DFD3]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6F56]">
            Product Catalogue
          </p>
          <h1 className="mt-2 font-editorial text-4xl sm:text-5xl font-medium text-[#2C221B]">
            Tracked Fragrances
          </h1>
          <p className="mt-2.5 max-w-xl text-[14px] text-[#786A5E]">
            Separate verified price columns for each of your three shopping websites, normalized
            by brand, concentration, and bottle size.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => void refreshPerfumes()}
            disabled={perfumesLoading}
            className="inline-flex items-center gap-2 rounded-full border border-[#D6C7B5] bg-white px-4 py-2 text-[12.5px] font-medium text-[#4A382B] hover:border-[#8C6F56] disabled:opacity-60 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${perfumesLoading ? 'animate-spin' : ''}`} />
            Refresh API
          </button>
          <Link
            to="/identify"
            className="inline-flex items-center gap-2 rounded-full bg-[#4A382B] px-4.5 py-2 text-[12.5px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] transition-colors"
          >
            <Camera className="h-3.5 w-3.5" />
            Add via Photo
          </Link>
        </div>
      </div>

      {/* Configured Store Header Strip */}
      <div className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-3">
        {stores.map((store) => (
          <div
            key={store.slot}
            className="flex items-center justify-between gap-3 rounded-xl border border-[#E8DFD3] bg-white px-4 py-3"
          >
            <div className="min-w-0">
              <p className="text-[11px] uppercase tracking-[0.12em] text-[#9A8774]">
                Store Slot {store.slot}
              </p>
              <p className="mt-0.5 truncate text-[13.5px] font-medium text-[#2C221B]">
                {store.url ? store.label : 'Not configured'}
              </p>
              <p className="truncate text-[11.5px] text-[#786A5E]">
                {store.domain || 'Configure in Dashboard'}
              </p>
            </div>
            <StatusBadge
              tone={
                store.url
                  ? store.authorizationStatus === 'authorized'
                    ? 'sage'
                    : 'amber'
                  : 'outline'
              }
              dot={Boolean(store.url)}
            >
              {store.url
                ? store.authorizationStatus === 'authorized'
                  ? 'Active'
                  : 'Auth Pending'
                : 'Empty'}
            </StatusBadge>
          </div>
        ))}
      </div>

      {/* Filters Toolbar */}
      <div className="mt-6 flex flex-col lg:flex-row gap-3 rounded-2xl border border-[#E8DFD3] bg-white p-4 shadow-editorial">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#9A8774]" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by brand, fragrance name, or concentration..."
            className="w-full rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] pl-10 pr-4 py-2.5 text-[13.5px] text-[#2C221B] placeholder:text-[#A59687] focus:border-[#8C6F56] focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center gap-1.5 text-[12px] text-[#786A5E] px-1">
            <SlidersHorizontal className="h-3.5 w-3.5" />
            Filters
          </div>

          <select
            value={variant}
            onChange={(e) => setVariant(e.target.value)}
            aria-label="Filter by concentration"
            className="rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-3 py-2.5 text-[13px] text-[#2C221B] focus:border-[#8C6F56] focus:outline-none"
          >
            {VARIANTS.map((v) => (
              <option key={v} value={v}>
                {v === 'All' ? 'All Variants' : v}
              </option>
            ))}
          </select>

          <select
            value={sizeMl}
            onChange={(e) => setSizeMl(e.target.value)}
            aria-label="Filter by bottle size"
            className="rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-3 py-2.5 text-[13px] text-[#2C221B] focus:border-[#8C6F56] focus:outline-none"
          >
            {SIZES.map((s) => (
              <option key={s} value={s}>
                {s === 'All' ? 'All Sizes' : s === '0' ? 'Size unlisted' : `${s} ml`}
              </option>
            ))}
          </select>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'lowest' | 'recent' | 'alpha')}
            aria-label="Sort products"
            className="rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-3 py-2.5 text-[13px] text-[#2C221B] focus:border-[#8C6F56] focus:outline-none"
          >
            <option value="lowest">Sort: Lowest price</option>
            <option value="recent">Sort: Recently checked</option>
            <option value="alpha">Sort: Brand A–Z</option>
          </select>
        </div>
      </div>

      {/* Product Grid or Honest Empty State */}
      {filtered.length > 0 ? (
        <div className="mt-8 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((product) => (
            <article
              key={product.id}
              className="flex flex-col overflow-hidden rounded-2xl border border-[#E8DFD3] bg-white shadow-card-hover"
            >
              <div className="flex h-48 items-center justify-center bg-[#F2ECE4] border-b border-[#E8DFD3]">
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt={`${product.brand} ${product.name}`}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="font-editorial text-xl italic text-[#8C6F56]">
                    {product.brand}
                  </span>
                )}
              </div>

              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6F56]">
                      {product.brand}
                    </p>
                    <h2 className="mt-0.5 font-editorial text-2xl font-medium text-[#2C221B]">
                      {product.name}
                    </h2>
                  </div>
                  <StatusBadge tone="neutral">
                    {product.variant} &middot; {product.sizeMl > 0 ? `${product.sizeMl}ml` : 'Size unlisted'}
                  </StatusBadge>
                </div>

                <div className="mt-4 space-y-2 border-t border-[#E8DFD3] pt-4">
                  {[1, 2, 3].map((slot) => {
                    const offer = product.offers.find((o) => o.storeSlot === slot)
                    const storeMeta = stores[slot - 1]
                    const isLowest = product.lowestStoreSlot === slot && offer?.price !== null
                    return (
                      <div
                        key={slot}
                        className={`rounded-lg px-3 py-2 text-[13px] ${
                          isLowest
                            ? 'bg-[#EEF3EF] border border-[#D3E0D5]'
                            : 'bg-[#FAF8F5] border border-[#E8DFD3]'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[#4A382B]">
                            {offer?.storeLabel || storeMeta?.label || `Website ${slot}`}
                          </span>
                          <span className="font-semibold text-[#2C221B] tabular-nums shrink-0">
                            {offer?.price !== null && offer?.price !== undefined
                              ? formatCurrency(offer.price, offer.currency)
                              : storeMeta?.url
                                ? '— Not listed'
                                : '— Empty'}
                          </span>
                        </div>
                        {offer && (
                          <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#786A5E]">
                            <span>
                              {offer.inStock === true
                                ? 'In stock'
                                : offer.inStock === false
                                  ? 'Out of stock'
                                  : 'Stock unknown'}
                              {offer.discountLabel ? ` · ${offer.discountLabel}` : ''}
                            </span>
                            {offer.discountLabel && (
                              <span>Offer timing: {offer.discountTimingLabel || 'Not announced'}</span>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>

                <div className="mt-auto pt-4 flex items-center justify-between text-[12px] text-[#786A5E]">
                  <span>Checked: {formatRelativeDate(product.lastUpdatedAt)}</span>
                  <Link
                    to={`/compare?id=${encodeURIComponent(product.id)}`}
                    className="font-medium text-[#8C6F56] hover:text-[#2C221B] transition-colors"
                  >
                    History &rarr;
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-8 rounded-3xl border border-dashed border-[#D6C7B5] bg-white px-6 py-16 text-center shadow-editorial">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-[#E8DFD3] bg-[#FAF8F5] text-[#8C6F56]">
            <Globe className="h-6 w-6" />
          </div>
          <h2 className="mt-5 font-editorial text-3xl font-medium text-[#2C221B]">
            {backendStatus === 'connected'
              ? 'No matching perfumes in your catalogue yet'
              : 'No live catalogue data connected yet'}
          </h2>
          <p className="mx-auto mt-2.5 max-w-lg text-[13.5px] leading-relaxed text-[#786A5E]">
            PerfumeLens intentionally displays zero fabricated retail prices. Connect the Stage 2
            Python FastAPI backend and authorized retailer feeds to populate real per-store offers
            across Website 1, Website 2, and Website 3.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/dashboard"
              className="inline-flex items-center gap-2 rounded-full bg-[#4A382B] px-5.5 py-2.5 text-[13px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] transition-colors"
            >
              Configure 3 Store URLs
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/integrations"
              className="inline-flex items-center gap-2 rounded-full border border-[#D6C7B5] bg-[#FAF8F5] px-5.5 py-2.5 text-[13px] font-medium text-[#2C221B] hover:border-[#8C6F56] transition-colors"
            >
              View Integration Setup
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
