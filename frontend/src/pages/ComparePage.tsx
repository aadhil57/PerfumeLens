import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { CheckCircle2, Info, ArrowRight, Scale } from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { apiClient } from '../lib/api'
import { PriceHistoryChart } from '../components/PriceHistoryChart'
import { StatusBadge } from '../components/StatusBadge'
import { formatCurrency } from '../lib/validators'
import type { ConcentrationVariant, PriceSnapshot } from '../types/perfume'

const MATCHING_RULES = [
  {
    label: 'Brand Normalization',
    detail: 'Collapses aliases, accents, and casing (e.g., Maison / House suffixes) before matching.',
  },
  {
    label: 'Variant / Concentration',
    detail: 'Separates Eau de Toilette (EDT), Eau de Parfum (EDP), Parfum, and Extrait strictly.',
  },
  {
    label: 'Bottle Size Conversion',
    detail: 'Standardizes fluid ounces into milliliters (e.g., 3.4 fl oz = 100 ml) for fair comparisons.',
  },
  {
    label: 'Lowest Verified Price',
    detail: 'Highlights the minimum in-stock price across your 3 configured websites with timestamp.',
  },
]

export function ComparePage() {
  const { stores, perfumes, backendStatus } = useApp()
  const [searchParams] = useSearchParams()
  const [brandQuery, setBrandQuery] = useState('')
  const [variantFilter, setVariantFilter] = useState<ConcentrationVariant | 'All'>('All')
  const [sizeFilter, setSizeFilter] = useState('All')
  const [selectedPerfumeId, setSelectedPerfumeId] = useState<string | null>(
    searchParams.get('id'),
  )
  const [historyData, setHistoryData] = useState<PriceSnapshot[]>([])

  const matchedPerfumes = perfumes.filter((p) => {
    const brandMatch =
      !brandQuery.trim() ||
      `${p.brand} ${p.name}`.toLowerCase().includes(brandQuery.trim().toLowerCase())
    const variantMatch = variantFilter === 'All' || p.variant === variantFilter
    const sizeMatch = sizeFilter === 'All' || String(p.sizeMl) === sizeFilter
    return brandMatch && variantMatch && sizeMatch
  })

  const activePerfume =
    perfumes.find((p) => p.id === selectedPerfumeId) || matchedPerfumes[0] || null

  useEffect(() => {
    if (backendStatus !== 'connected' || !activePerfume) {
      setHistoryData([])
      return
    }
    let cancelled = false
    apiClient
      .getPriceHistory(activePerfume.id, '90D')
      .then((rows) => {
        if (!cancelled) setHistoryData(rows)
      })
      .catch(() => {
        if (!cancelled) setHistoryData([])
      })
    return () => {
      cancelled = true
    }
  }, [activePerfume, backendStatus])

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-8 py-12 space-y-8">
      {/* Header */}
      <div className="pb-8 border-b border-[#E8DFD3]">
        <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6F56]">
          Exact Comparison Engine
        </p>
        <h1 className="mt-2 font-editorial text-4xl sm:text-5xl font-medium text-[#2C221B]">
          Compare by Brand, Variant &amp; Size
        </h1>
        <p className="mt-2.5 max-w-2xl text-[14px] text-[#786A5E]">
          Align identical bottles across your three configured shopping websites, surface the
          lowest verified offer, and inspect price movement over time.
        </p>
      </div>

      {/* Match Criteria Bar */}
      <div className="rounded-2xl border border-[#E8DFD3] bg-white p-5 shadow-editorial">
        <div className="flex items-center gap-2 mb-4 text-[12px] font-semibold uppercase tracking-[0.12em] text-[#8C6F56]">
          <Scale className="h-4 w-4" />
          Strict Match Criteria
        </div>
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          <div className="md:col-span-6">
            <label htmlFor="compare-brand" className="block text-[12px] font-medium text-[#786A5E] mb-1">
              Brand or Fragrance Name
            </label>
            <input
              id="compare-brand"
              type="text"
              value={brandQuery}
              onChange={(e) => setBrandQuery(e.target.value)}
              placeholder="e.g. Diptyque, Byredo, Jo Malone..."
              className="w-full rounded-xl border border-[#D6C7B5] bg-[#FAF8F5] px-3.5 py-2.5 text-[13.5px] text-[#2C221B] placeholder:text-[#A59687] focus:border-[#8C6F56] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="md:col-span-3">
            <label htmlFor="compare-variant" className="block text-[12px] font-medium text-[#786A5E] mb-1">
              Concentration / Variant
            </label>
            <select
              id="compare-variant"
              value={variantFilter}
              onChange={(e) => setVariantFilter(e.target.value as ConcentrationVariant | 'All')}
              className="w-full rounded-xl border border-[#D6C7B5] bg-[#FAF8F5] px-3.5 py-2.5 text-[13.5px] text-[#2C221B] focus:border-[#8C6F56] focus:outline-none"
            >
              <option value="All">All Variants</option>
              <option value="Perfume Oil">Concentrated Perfume Oil</option>
              <option value="EDP">Eau de Parfum (EDP)</option>
              <option value="EDT">Eau de Toilette (EDT)</option>
              <option value="Parfum">Parfum</option>
              <option value="Extrait">Extrait de Parfum</option>
              <option value="Cologne">Cologne</option>
              <option value="Body Mist">Body Mist</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <label htmlFor="compare-size" className="block text-[12px] font-medium text-[#786A5E] mb-1">
              Bottle Size (ml)
            </label>
            <select
              id="compare-size"
              value={sizeFilter}
              onChange={(e) => setSizeFilter(e.target.value)}
              className="w-full rounded-xl border border-[#D6C7B5] bg-[#FAF8F5] px-3.5 py-2.5 text-[13.5px] text-[#2C221B] focus:border-[#8C6F56] focus:outline-none"
            >
              <option value="All">All Sizes</option>
              <option value="0">Size unlisted</option>
              <option value="12">12 ml</option>
              <option value="15">15 ml</option>
              <option value="30">30 ml (1.0 fl oz)</option>
              <option value="50">50 ml (1.7 fl oz)</option>
              <option value="75">75 ml (2.5 fl oz)</option>
              <option value="100">100 ml (3.4 fl oz)</option>
              <option value="200">200 ml (6.8 fl oz)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Comparison Matrix */}
      <div className="overflow-hidden rounded-2xl border border-[#E8DFD3] bg-white shadow-editorial">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8DFD3] px-6 py-4 bg-[#FAF8F5]/70">
          <div className="flex items-center gap-2.5">
            <h2 className="font-editorial text-2xl font-medium text-[#2C221B]">
              Side-by-Side Matrix
            </h2>
            <StatusBadge tone="neutral">
              {variantFilter} &middot; {sizeFilter} ml
            </StatusBadge>
          </div>
          <Link
            to="/dashboard"
            className="text-[12.5px] font-medium text-[#8C6F56] hover:text-[#2C221B] transition-colors"
          >
            Edit 3 Store URLs &rarr;
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E8DFD3] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6F56]">
                <th className="px-6 py-3.5">Perfume &amp; Variant</th>
                {stores.map((store) => (
                  <th key={store.slot} className="px-5 py-3.5">
                    <div>{store.url ? store.label : `Website ${store.slot}`}</div>
                    <div className="font-normal normal-case tracking-normal text-[11px] text-[#9A8774] mt-0.5">
                      {store.domain || 'Not configured'}
                    </div>
                  </th>
                ))}
                <th className="px-6 py-3.5 text-right">Lowest Verified</th>
              </tr>
            </thead>
            <tbody>
              {matchedPerfumes.length > 0 ? (
                matchedPerfumes.map((item) => (
                  <tr
                    key={item.id}
                    onClick={() => setSelectedPerfumeId(item.id)}
                    className={`cursor-pointer border-b border-[#E8DFD3]/70 last:border-b-0 transition-colors ${
                      activePerfume?.id === item.id ? 'bg-[#F2ECE4]/55' : 'hover:bg-[#FAF8F5]/60'
                    }`}
                  >
                    <td className="px-6 py-4">
                      <p className="text-[11px] uppercase tracking-[0.1em] text-[#8C6F56]">
                        {item.brand}
                      </p>
                      <p className="font-editorial text-xl text-[#2C221B]">{item.name}</p>
                      <p className="text-[12px] text-[#786A5E]">
                        {item.variant} &middot; {item.sizeMl > 0 ? `${item.sizeMl} ml` : 'Size unlisted'}
                      </p>
                    </td>
                    {[1, 2, 3].map((slot) => {
                      const offer = item.offers.find((o) => o.storeSlot === slot)
                      const isLowest = item.lowestStoreSlot === slot && offer?.price !== null
                      return (
                        <td key={slot} className="px-5 py-4 tabular-nums">
                          <span
                            className={`text-[14px] font-medium ${
                              isLowest ? 'text-[#3F5945]' : 'text-[#2C221B]'
                            }`}
                          >
                            {offer?.price !== null && offer?.price !== undefined
                              ? formatCurrency(offer.price, offer.currency)
                              : '—'}
                          </span>
                          {isLowest && (
                            <span className="ml-2 rounded-full bg-[#EEF3EF] px-2 py-0.5 text-[10px] font-semibold text-[#3F5945]">
                              LOW
                            </span>
                          )}
                        </td>
                      )
                    })}
                    <td className="px-6 py-4 text-right font-semibold text-[#2C221B] tabular-nums">
                      {formatCurrency(item.lowestPrice, item.lowestCurrency)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={5} className="px-6 py-14 text-center">
                    <div className="mx-auto max-w-md space-y-2.5">
                      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DFD3] bg-[#FAF8F5] text-[#8C6F56]">
                        <Info className="h-4.5 w-4.5" />
                      </div>
                      <p className="text-[14px] font-medium text-[#2C221B]">
                        Waiting for authorized retailer price feeds
                      </p>
                      <p className="text-[12.5px] leading-relaxed text-[#786A5E]">
                        Matching rows appear automatically once the FastAPI backend ingests live
                        offers for {variantFilter} &middot; {sizeFilter} ml bottles from your
                        configured websites. No mock prices are substituted.
                      </p>
                      <div className="pt-2">
                        <Link
                          to="/integrations"
                          className="inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#8C6F56] hover:text-[#2C221B]"
                        >
                          See required data source access
                          <ArrowRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Price History Chart */}
      <PriceHistoryChart
        data={historyData}
        stores={stores}
        title={
          activePerfume
            ? `Price History — ${activePerfume.brand} ${activePerfume.name}`
            : `Price History (${variantFilter} · ${sizeFilter === 'All' ? 'All sizes' : `${sizeFilter} ml`})`
        }
        subtitle={
          activePerfume
            ? `Verified snapshots stored in SQLite (${activePerfume.lowestCurrency}). Click any row above to switch bottle.`
            : 'Plots lowest and per-store verified snapshots once Stage 2 tracking begins.'
        }
      />

      {/* Matching Rules */}
      <div className="rounded-2xl border border-[#E8DFD3] bg-[#F2ECE4]/55 p-6">
        <h3 className="font-editorial text-2xl font-medium text-[#2C221B]">
          How Matching Accuracy Works
        </h3>
        <div className="mt-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {MATCHING_RULES.map((rule) => (
            <div key={rule.label} className="rounded-xl border border-[#E8DFD3] bg-white p-4">
              <div className="flex items-center gap-2 text-[13px] font-medium text-[#2C221B]">
                <CheckCircle2 className="h-4 w-4 text-[#8C6F56] shrink-0" />
                {rule.label}
              </div>
              <p className="mt-2 text-[12.5px] leading-relaxed text-[#786A5E]">{rule.detail}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
