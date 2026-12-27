import { useState } from 'react'
import { Globe, Check, Trash2, ShieldAlert, ExternalLink } from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { deriveLabelFromDomain, validateStoreUrl } from '../lib/validators'
import { StatusBadge } from './StatusBadge'
import type { StoreSlot } from '../types/perfume'

function StoreSlotEditor({ slotData }: { slotData: StoreSlot }) {
  const { stores, backendStatus, saveStoreSlot, clearStoreSlot } = useApp()
  const [urlInput, setUrlInput] = useState(slotData.url)
  const [labelInput, setLabelInput] = useState(
    slotData.url ? slotData.label : '',
  )
  const [error, setError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    const result = validateStoreUrl(urlInput)
    if (!result.valid) {
      setError(result.error || 'Please enter a valid website URL.')
      return
    }

    const duplicate = stores.find(
      (other) => other.slot !== slotData.slot && other.domain && other.domain === result.domain,
    )
    if (duplicate) {
      setError(`${result.domain} is already configured in Website ${duplicate.slot}.`)
      return
    }

    setSaving(true)
    try {
      const label = labelInput.trim() || deriveLabelFromDomain(result.domain)
      await saveStoreSlot(slotData.slot, label, result.normalizedUrl, result.domain)
      setUrlInput(result.normalizedUrl)
      setLabelInput(label)
    } finally {
      setSaving(false)
    }
  }

  const handleClear = async () => {
    await clearStoreSlot(slotData.slot)
    setUrlInput('')
    setLabelInput('')
    setError(null)
  }

  const isConfigured = Boolean(slotData.url)

  return (
    <form
      onSubmit={handleSave}
      className="rounded-xl border border-[#E8DFD3] bg-[#FAF8F5]/70 p-4.5 transition-colors hover:border-[#D6C7B5]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 mb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white border border-[#E8DFD3] text-[12px] font-semibold text-[#4A382B] tabular-nums">
            {slotData.slot}
          </span>
          <span className="text-[13.5px] font-medium text-[#2C221B]">
            Shopping Website {slotData.slot}
          </span>
        </div>

        {isConfigured ? (
          slotData.authorizationStatus === 'authorized' ? (
            <StatusBadge tone="sage" dot>
              Connector Active
            </StatusBadge>
          ) : (
            <StatusBadge tone="amber" dot>
              {backendStatus === 'connected' ? 'Awaiting API Auth' : 'Draft · Auth Required'}
            </StatusBadge>
          )
        ) : (
          <StatusBadge tone="outline">Empty slot</StatusBadge>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
        <div className="md:col-span-4">
          <label
            htmlFor={`store-label-${slotData.slot}`}
            className="block text-[11.5px] font-medium text-[#786A5E] mb-1"
          >
            Display Label
          </label>
          <input
            id={`store-label-${slotData.slot}`}
            type="text"
            value={labelInput}
            onChange={(e) => setLabelInput(e.target.value)}
            placeholder={`e.g. Boutique ${slotData.slot}`}
            className="w-full rounded-lg border border-[#D6C7B5] bg-white px-3 py-2 text-[13px] text-[#2C221B] placeholder:text-[#B0A191] focus:border-[#8C6F56] focus:outline-none"
          />
        </div>

        <div className="md:col-span-8">
          <label
            htmlFor={`store-url-${slotData.slot}`}
            className="block text-[11.5px] font-medium text-[#786A5E] mb-1"
          >
            Website URL (HTTPS)
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <Globe className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9A8774]" />
              <input
                id={`store-url-${slotData.slot}`}
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value)
                  if (error) setError(null)
                }}
                placeholder="https://example-perfume-store.com"
                className="w-full rounded-lg border border-[#D6C7B5] bg-white pl-8.5 pr-3 py-2 text-[13px] text-[#2C221B] placeholder:text-[#B0A191] focus:border-[#8C6F56] focus:outline-none"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#4A382B] px-4 py-2 text-[12.5px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] disabled:opacity-60 transition-colors shrink-0"
            >
              <Check className="h-3.5 w-3.5" />
              Save URL
            </button>

            {isConfigured && (
              <button
                type="button"
                onClick={handleClear}
                aria-label={`Remove Website ${slotData.slot}`}
                className="inline-flex items-center justify-center rounded-lg border border-[#D6C7B5] bg-white px-2.5 py-2 text-[#786A5E] hover:text-[#944F44] hover:border-[#E7CDC9] transition-colors shrink-0"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {error && (
        <p className="mt-2.5 text-[12px] text-[#944F44] font-medium">{error}</p>
      )}

      {isConfigured && (
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[#E8DFD3]/80 text-[12px] text-[#786A5E]">
          <span className="inline-flex items-center gap-1.5">
            <ShieldAlert
              className={`h-3.5 w-3.5 ${
                slotData.authorizationStatus === 'authorized' ? 'text-[#4E6B55]' : 'text-[#8E6D35]'
              }`}
            />
            {slotData.authorizationStatus === 'authorized' ? (
              <span>
                Connected:{' '}
                <strong className="font-medium text-[#4A382B]">{slotData.domain}</strong>
                {slotData.notes ? ` · ${slotData.notes}` : ''}
              </span>
            ) : (
              <span>
                Needs authorized API or affiliate feed for{' '}
                <strong className="font-medium text-[#4A382B]">{slotData.domain}</strong>
              </span>
            )}
          </span>
          <a
            href={slotData.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[#8C6F56] hover:text-[#4A382B] transition-colors shrink-0"
          >
            Visit site <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      )}
    </form>
  )
}

export function StoreUrlManager() {
  const { stores, configuredStoreCount, backendStatus } = useApp()

  return (
    <section className="rounded-2xl border border-[#E8DFD3] bg-white p-6 shadow-editorial">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
        <div>
          <h2 className="font-editorial text-2xl font-medium text-[#2C221B]">
            Your Three Shopping Websites
          </h2>
          <p className="mt-1 text-[13px] text-[#786A5E]">
            Add up to three retail domains to compare matching perfume prices side by side.
          </p>
        </div>
        <StatusBadge tone={configuredStoreCount === 3 ? 'sage' : 'neutral'}>
          {configuredStoreCount} / 3 configured
        </StatusBadge>
      </div>

      {backendStatus !== 'connected' && (
        <div className="mb-4 rounded-xl border border-[#E7D8BC] bg-[#F8F2E6] px-4 py-3 text-[12.5px] leading-relaxed text-[#6E5220]">
          <strong>Stage 1 Local Draft Mode:</strong> URLs you enter here are validated and saved
          in your browser so you can test the flow. They will sync to your FastAPI database once
          Stage 2 is active, and live price checks will only run through authorized APIs or
          affiliate feeds.
        </div>
      )}

      <div className="space-y-3.5">
        {stores.map((slot) => (
          <StoreSlotEditor key={slot.slot} slotData={slot} />
        ))}
      </div>
    </section>
  )
}
