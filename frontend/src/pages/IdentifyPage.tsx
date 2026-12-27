import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Camera,
  Upload,
  X,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  ArrowRight,
  Image as ImageIcon,
  ExternalLink,
} from 'lucide-react'
import { apiClient, ApiError } from '../lib/api'
import { formatBytes, formatCurrency, validateImageFile } from '../lib/validators'
import { useApp } from '../contexts/AppContext'
import { StatusBadge } from '../components/StatusBadge'
import type { IdentificationResponse } from '../types/perfume'

export function IdentifyPage() {
  const { backendStatus, pushToast } = useApp()
  const inputRef = useRef<HTMLInputElement>(null)

  const [file, setFile] = useState<File | null>(null)
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [dimensions, setDimensions] = useState<{ w: number; h: number } | null>(null)
  const [dragActive, setDragActive] = useState(false)
  const [fileError, setFileError] = useState<string | null>(null)

  const [brandHint, setBrandHint] = useState('')
  const [sizeHint, setSizeHint] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [result, setResult] = useState<IdentificationResponse | null>(null)
  const [apiNotice, setApiNotice] = useState<{ title: string; message: string; isConfig: boolean } | null>(null)

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl)
    }
  }, [previewUrl])

  const handleSelectedFile = (candidate: File | null) => {
    setFileError(null)
    setResult(null)
    setApiNotice(null)
    if (!candidate) return

    const validationError = validateImageFile(candidate)
    if (validationError) {
      setFileError(validationError)
      return
    }

    if (previewUrl) URL.revokeObjectURL(previewUrl)
    const objectUrl = URL.createObjectURL(candidate)
    setFile(candidate)
    setPreviewUrl(objectUrl)

    const img = new window.Image()
    img.onload = () => setDimensions({ w: img.naturalWidth, h: img.naturalHeight })
    img.src = objectUrl
  }

  const handleRemove = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
    setFile(null)
    setPreviewUrl(null)
    setDimensions(null)
    setFileError(null)
    setResult(null)
    setApiNotice(null)
    if (inputRef.current) inputRef.current.value = ''
  }

  const handleIdentify = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!file) {
      setFileError('Please select a perfume bottle image first.')
      return
    }

    setSubmitting(true)
    setResult(null)
    setApiNotice(null)

    try {
      const response = await apiClient.identifyPerfume(file, {
        brand: brandHint.trim() || undefined,
        sizeMl: sizeHint || undefined,
      })
      setResult(response)
      if (response.status === 'matched') {
        const via = response.fallbackUsed ? 'local OCR fallback' : response.provider || 'AI'
        pushToast(
          `Matched ${response.matches?.length || response.candidates.length} product(s) via ${via}.`,
          'success',
        )
      } else if (response.status === 'provider-not-configured') {
        pushToast('Gemini API key is not configured yet.', 'warning')
      } else {
        pushToast(
          response.fallbackUsed
            ? 'Analyzed via free local OCR fallback.'
            : 'Image analyzed — review detected details.',
          'info',
        )
      }
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.isNetworkError) {
          setApiNotice({
            title: 'Vision AI Endpoint Not Connected',
            message: error.message,
            isConfig: true,
          })
          pushToast('FastAPI backend is not reachable.', 'warning')
        } else if (error.status === 402 || error.status === 429) {
          setApiNotice({
            title:
              error.status === 402
                ? 'Gemini Billing / Project Tier Required'
                : 'Gemini Quota / Rate Limit Reached',
            message: error.message,
            isConfig: false,
          })
          pushToast(
            error.status === 402
              ? 'Enable Gemini API billing in Google AI Studio.'
              : 'Gemini API quota exceeded — try again shortly.',
            'warning',
          )
        } else if (error.status === 400 || error.status === 413) {
          setApiNotice({
            title: 'Invalid Image Upload',
            message: error.message,
            isConfig: false,
          })
          pushToast('Please upload a valid JPG, PNG, or WebP image.', 'warning')
        } else {
          setApiNotice({
            title: 'Gemini Identification Error',
            message: error.message,
            isConfig: false,
          })
          pushToast('Gemini AI could not process this image.', 'warning')
        }
      } else {
        setApiNotice({
          title: 'Identification Error',
          message: 'Could not reach the Vision AI identification endpoint.',
          isConfig: false,
        })
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-8 py-12">
      <div className="pb-8 border-b border-[#E8DFD3] flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6F56]">
            AI Perfume Identifier
          </p>
          <h1 className="mt-2 font-editorial text-4xl sm:text-5xl font-medium text-[#2C221B]">
            Identify from a Photo
          </h1>
          <p className="mt-2.5 max-w-2xl text-[14px] text-[#786A5E]">
            Upload a clear photo of any perfume bottle or label. Images are validated locally and
            sent to the server-side Vision AI endpoint in Stage 2 so your API keys remain secure.
          </p>
        </div>

        <StatusBadge tone={backendStatus === 'connected' ? 'sage' : 'amber'} dot>
          {backendStatus === 'connected' ? 'Gemini Endpoint Live' : 'Vision API Offline'}
        </StatusBadge>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Upload Column */}
        <form onSubmit={handleIdentify} className="lg:col-span-7 space-y-5">
          <div
            onDragOver={(e) => {
              e.preventDefault()
              setDragActive(true)
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault()
              setDragActive(false)
              handleSelectedFile(e.dataTransfer.files?.[0] || null)
            }}
            className={`relative rounded-3xl border-2 border-dashed p-6 sm:p-8 transition-colors ${
              dragActive
                ? 'border-[#8C6F56] bg-[#F2ECE4]'
                : 'border-[#D6C7B5] bg-white hover:border-[#B59B82]'
            }`}
          >
            <input
              ref={inputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => handleSelectedFile(e.target.files?.[0] || null)}
              className="sr-only"
              id="perfume-image-input"
            />

            {previewUrl && file ? (
              <div className="space-y-4">
                <div className="relative overflow-hidden rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] aspect-[16/10] flex items-center justify-center">
                  <img
                    src={previewUrl}
                    alt="Uploaded perfume preview"
                    className="h-full w-full object-contain"
                  />
                  <button
                    type="button"
                    onClick={handleRemove}
                    aria-label="Remove uploaded image"
                    className="absolute right-3 top-3 flex h-8 w-8 items-center justify-center rounded-full border border-[#D6C7B5] bg-white/95 text-[#4A382B] hover:text-[#944F44] transition-colors"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[12.5px] text-[#786A5E]">
                  <span className="inline-flex items-center gap-2 font-medium text-[#2C221B] truncate max-w-[280px]">
                    <ImageIcon className="h-4 w-4 text-[#8C6F56] shrink-0" />
                    {file.name}
                  </span>
                  <div className="flex items-center gap-3 tabular-nums">
                    <span>{formatBytes(file.size)}</span>
                    {dimensions && (
                      <span>
                        {dimensions.w} &times; {dimensions.h} px
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      className="font-medium text-[#8C6F56] hover:text-[#2C221B]"
                    >
                      Replace
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <label
                htmlFor="perfume-image-input"
                className="flex cursor-pointer flex-col items-center justify-center py-10 text-center"
              >
                <div className="flex h-14 w-14 items-center justify-center rounded-full border border-[#E8DFD3] bg-[#FAF8F5] text-[#8C6F56]">
                  <Upload className="h-6 w-6" />
                </div>
                <p className="mt-4 font-editorial text-2xl font-medium text-[#2C221B]">
                  Drop a perfume bottle photo here
                </p>
                <p className="mt-1.5 text-[13px] text-[#786A5E]">
                  or click to browse your device &middot; JPG, PNG, WebP up to 10 MB
                </p>
                <span className="mt-5 inline-flex items-center gap-2 rounded-full border border-[#D6C7B5] bg-[#FAF8F5] px-4.5 py-2 text-[12.5px] font-medium text-[#4A382B]">
                  <Camera className="h-3.5 w-3.5 text-[#8C6F56]" />
                  Choose Image
                </span>
              </label>
            )}
          </div>

          {fileError && (
            <div className="flex items-start gap-2.5 rounded-xl border border-[#E7CDC9] bg-[#F8ECEA] px-4 py-3 text-[13px] text-[#834238]">
              <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
              <span>{fileError}</span>
            </div>
          )}

          {/* Optional Hints */}
          <div className="rounded-2xl border border-[#E8DFD3] bg-white p-5 shadow-editorial">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-[#8C6F56]">
              Optional Disambiguation Hints
            </p>
            <div className="mt-3.5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="brand-hint" className="block text-[12px] text-[#786A5E] mb-1">
                  Brand hint (optional)
                </label>
                <input
                  id="brand-hint"
                  type="text"
                  value={brandHint}
                  onChange={(e) => setBrandHint(e.target.value)}
                  placeholder="e.g. Creed, Le Labo, Chanel"
                  className="w-full rounded-lg border border-[#D6C7B5] bg-[#FAF8F5] px-3 py-2 text-[13px] text-[#2C221B] placeholder:text-[#A59687] focus:border-[#8C6F56] focus:bg-white focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="size-hint" className="block text-[12px] text-[#786A5E] mb-1">
                  Bottle size hint (optional)
                </label>
                <select
                  id="size-hint"
                  value={sizeHint}
                  onChange={(e) => setSizeHint(e.target.value)}
                  className="w-full rounded-lg border border-[#D6C7B5] bg-[#FAF8F5] px-3 py-2 text-[13px] text-[#2C221B] focus:border-[#8C6F56] focus:outline-none"
                >
                  <option value="">Detect automatically</option>
                  <option value="30">30 ml</option>
                  <option value="50">50 ml</option>
                  <option value="75">75 ml</option>
                  <option value="100">100 ml</option>
                  <option value="200">200 ml</option>
                </select>
              </div>
            </div>

            <button
              type="submit"
              disabled={!file || submitting}
              className="mt-5 w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#4A382B] px-6 py-3 text-[13.5px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              <Sparkles className="h-4 w-4" />
              {submitting ? 'Analyzing bottle image...' : 'Identify Perfume with AI'}
            </button>
          </div>
        </form>

        {/* Results / Integration Schema Column */}
        <div className="lg:col-span-5 space-y-5">
          {apiNotice && (
            <div className="rounded-2xl border border-[#E7D8BC] bg-[#F8F2E6] p-5 text-[#6E5220]">
              <p className="text-[13px] font-semibold">{apiNotice.title}</p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed">{apiNotice.message}</p>
              {apiNotice.isConfig && (
                <>
                  <p className="mt-2.5 text-[12.5px] leading-relaxed">
                    Your image passed local validation. No fake AI prediction is generated. Verify
                    <code className="mx-1 rounded bg-white/80 px-1.5 py-0.5 text-[11.5px]">
                      GEMINI_API_KEY
                    </code>
                    is configured in
                    <code className="mx-1 rounded bg-white/80 px-1.5 py-0.5 text-[11.5px]">
                      backend/.env
                    </code>
                    and that the FastAPI server is running.
                  </p>
                  <Link
                    to="/integrations"
                    className="mt-3 inline-flex items-center gap-1.5 text-[12.5px] font-medium text-[#4A382B] underline underline-offset-4"
                  >
                    Review integration checklist
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </>
              )}
            </div>
          )}

          {result ? (
            <div className="space-y-5">
              {/* Structured Detection Card */}
              <div className="rounded-2xl border border-[#E8DFD3] bg-white p-6 shadow-editorial">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-editorial text-2xl font-medium text-[#2C221B]">
                    Detected Perfume Details
                  </h2>
                  <StatusBadge
                    tone={
                      result.method === 'gemini'
                        ? 'sage'
                        : result.fallbackUsed
                          ? 'amber'
                          : 'neutral'
                    }
                    dot
                  >
                    {result.method === 'gemini'
                      ? `Gemini · ${result.model || 'Vision'}`
                      : result.fallbackUsed
                        ? 'Local OCR Fallback (Free)'
                        : 'Local OCR (Free)'}
                  </StatusBadge>
                </div>

                {result.fallbackUsed && result.fallbackReason && (
                  <div className="mt-3 rounded-xl border border-[#E7D8BC] bg-[#F8F2E6] px-3.5 py-2.5 text-[12px] leading-relaxed text-[#6E5220]">
                    <strong className="font-semibold">Method used:</strong> {result.provider} (
                    {result.model}). {result.fallbackReason}
                  </div>
                )}

                <p className="mt-2.5 text-[13px] text-[#786A5E]">{result.rawMessage}</p>

                {result.ocrText !== undefined && (
                  <div className="mt-3 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-3.5 py-2.5 text-[12px] text-[#6E6054]">
                    <span className="font-semibold uppercase tracking-[0.1em] text-[10px] text-[#8C6F56] block mb-0.5">
                      Raw Text Read by Local OCR
                    </span>
                    {result.ocrText ? (
                      <span className="font-mono text-[11.5px] text-[#2C221B] break-words">
                        {result.ocrText}
                      </span>
                    ) : (
                      <span className="italic text-[#9A8774]">No legible text detected</span>
                    )}
                  </div>
                )}

                {result.detected && (
                  <div className="mt-4 space-y-3">
                    <div className="grid grid-cols-2 gap-2.5 text-[12.5px]">
                      {[
                        ['Brand', result.detected.brand],
                        ['Perfume Name', result.detected.name],
                        ['Variant', result.detected.variant],
                        ['Concentration', result.detected.concentration],
                        [
                          'Bottle Size',
                          result.detected.bottleSizeMl
                            ? `${result.detected.bottleSizeMl} ml`
                            : result.detected.bottleSizeLabel || 'unknown',
                        ],
                        ['Confidence', `${Math.round(result.detected.confidence * 100)}%`],
                      ].map(([label, val]) => (
                        <div
                          key={label}
                          className="rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-3 py-2"
                        >
                          <p className="text-[10.5px] uppercase tracking-[0.1em] text-[#9A8774]">
                            {label}
                          </p>
                          <p
                            className={`mt-0.5 font-medium tabular-nums ${
                              String(val).toLowerCase() === 'unknown'
                                ? 'italic text-[#9A8774]'
                                : 'text-[#2C221B]'
                            }`}
                          >
                            {val}
                          </p>
                        </div>
                      ))}
                    </div>
                    <p className="text-[12px] leading-relaxed text-[#6E6054]">
                      <strong className="text-[#4A382B]">Visual basis:</strong>{' '}
                      {result.detected.rationale}
                    </p>
                  </div>
                )}
              </div>

              {/* Matching SQLite Catalogue Products */}
              {result.matches && result.matches.length > 0 && (
                <div className="rounded-2xl border border-[#E8DFD3] bg-white p-6 shadow-editorial">
                  <div className="flex items-center justify-between gap-2 mb-4">
                    <h3 className="font-editorial text-2xl font-medium text-[#2C221B]">
                      Matching Catalogue Products
                    </h3>
                    <StatusBadge tone="sage" className="tabular-nums">
                      {result.matches.length} found
                    </StatusBadge>
                  </div>

                  <div className="space-y-3.5">
                    {result.matches.map((match) => {
                      const prod = match.product
                      const offer = prod.offers[0]
                      return (
                        <div
                          key={prod.id}
                          className="rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-4"
                        >
                          <div className="flex gap-3.5">
                            {prod.imageUrl ? (
                              <img
                                src={prod.imageUrl}
                                alt={`${prod.brand} ${prod.name}`}
                                className="h-16 w-16 rounded-lg border border-[#E8DFD3] bg-white object-cover shrink-0"
                              />
                            ) : (
                              <div className="flex h-16 w-16 items-center justify-center rounded-lg border border-[#E8DFD3] bg-[#F2ECE4] text-[10px] text-[#8C6F56] shrink-0">
                                No image
                              </div>
                            )}
                            <div className="min-w-0 flex-1">
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <p className="text-[10.5px] uppercase tracking-[0.12em] text-[#8C6F56]">
                                    {prod.brand}
                                  </p>
                                  <p className="font-editorial text-xl font-medium text-[#2C221B] truncate">
                                    {prod.name}
                                  </p>
                                </div>
                                <StatusBadge tone="neutral" className="tabular-nums shrink-0">
                                  {Math.round(match.score * 100)}%
                                </StatusBadge>
                              </div>
                              <p className="text-[12px] text-[#786A5E]">
                                {prod.variant} &middot;{' '}
                                {prod.sizeMl > 0 ? `${prod.sizeMl} ml` : 'Size unlisted'}
                              </p>
                            </div>
                          </div>

                          {offer && (
                            <div className="mt-3 rounded-lg border border-[#E8DFD3] bg-white px-3 py-2 text-[12.5px]">
                              <div className="flex items-center justify-between gap-2">
                                <span className="text-[#4A382B] font-medium">
                                  {offer.storeLabel}
                                </span>
                                <span className="font-semibold text-[#2C221B] tabular-nums">
                                  {formatCurrency(offer.price, offer.currency)}
                                </span>
                              </div>
                              <div className="mt-1 flex flex-wrap items-center justify-between gap-1 text-[11px] text-[#786A5E]">
                                <span>
                                  {offer.inStock === true
                                    ? 'In stock'
                                    : offer.inStock === false
                                      ? 'Out of stock'
                                      : 'Availability unknown'}
                                  {offer.discountLabel ? ` · ${offer.discountLabel}` : ''}
                                </span>
                                {offer.discountLabel && (
                                  <span>
                                    Offer timing: {offer.discountTimingLabel || 'Not announced'}
                                  </span>
                                )}
                              </div>
                            </div>
                          )}

                          <p className="mt-2 text-[11.5px] text-[#786A5E]">{match.matchReason}</p>

                          <div className="mt-2.5 flex flex-wrap items-center gap-3 text-[12px]">
                            {offer?.productUrl && (
                              <a
                                href={offer.productUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-medium text-[#4A382B] hover:text-[#8C6F56]"
                              >
                                View product <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                            <Link
                              to={`/compare?id=${encodeURIComponent(prod.id)}`}
                              className="inline-flex items-center gap-1 font-medium text-[#8C6F56] hover:text-[#2C221B]"
                            >
                              Compare &amp; history <ArrowRight className="h-3 w-3" />
                            </Link>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E8DFD3] bg-white p-6 shadow-editorial">
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C6F56]">
                Expected AI Output Schema
              </p>
              <h2 className="mt-2 font-editorial text-2xl font-medium text-[#2C221B]">
                What Vision AI Extracts
              </h2>
              <p className="mt-2 text-[13px] leading-relaxed text-[#786A5E]">
                Once connected to an authorized Vision AI model, each photo returns structured
                fields used to match your 3 shopping websites accurately.
              </p>

              <ul className="mt-5 space-y-3 text-[13px] text-[#4A382B]">
                {[
                  ['Brand & Fragrance House', 'Normalized official house name'],
                  ['Perfume Line / Title', 'Exact bottle name from front label'],
                  ['Concentration / Variant', 'EDP, EDT, Parfum, Extrait, or Cologne'],
                  ['Visible Volume', 'Parsed ml / fl oz size from label or glass'],
                  ['Confidence Score', 'Thresholded match rank before price lookup'],
                ].map(([label, hint]) => (
                  <li
                    key={label}
                    className="flex items-start gap-2.5 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-3.5 py-2.5"
                  >
                    <CheckCircle2 className="h-4 w-4 text-[#8C6F56] mt-0.5 shrink-0" />
                    <div>
                      <p className="font-medium text-[#2C221B]">{label}</p>
                      <p className="text-[12px] text-[#786A5E]">{hint}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-[#E8DFD3] bg-[#F2ECE4]/60 p-5 text-[12.5px] leading-relaxed text-[#6E6054]">
            <strong className="text-[#2C221B]">Photo tips for accurate matching:</strong> Keep
            the front label sharply focused, avoid harsh glass glare, and include the concentration
            text (such as <em>Eau de Parfum</em>) and bottom volume line if visible.
          </div>
        </div>
      </div>
    </div>
  )
}
