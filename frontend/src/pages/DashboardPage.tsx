import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Bell,
  BellRing,
  Camera,
  CheckCheck,
  Globe,
  Mail,
  Plus,
  Scale,
  ShieldCheck,
  Trash2,
} from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { StoreUrlManager } from '../components/StoreUrlManager'
import { PriceHistoryChart } from '../components/PriceHistoryChart'
import { StatusBadge } from '../components/StatusBadge'
import { formatCurrency } from '../lib/validators'
import type { ConcentrationVariant } from '../types/perfume'

export function DashboardPage() {
  const {
    user,
    backendStatus,
    stores,
    configuredStoreCount,
    perfumes,
    alerts,
    addAlertRule,
    removeAlertRule,
    toggleAlertRule,
    notifications,
    unreadCount,
    markNotificationRead,
    markAllNotificationsRead,
  } = useApp()

  const [perfumeQuery, setPerfumeQuery] = useState('')
  const [brand, setBrand] = useState('')
  const [variant, setVariant] = useState<ConcentrationVariant | 'Any'>('EDP')
  const [sizeMl, setSizeMl] = useState('100')
  const [condition, setCondition] = useState<'below-price' | 'percent-drop'>('below-price')
  const [targetValue, setTargetValue] = useState('')
  const [notifyEmail, setNotifyEmail] = useState(true)
  const [notifyWebsite, setNotifyWebsite] = useState(true)
  const [alertError, setAlertError] = useState<string | null>(null)

  const handleCreateAlert = async (e: React.FormEvent) => {
    e.preventDefault()
    setAlertError(null)

    if (!perfumeQuery.trim()) {
      setAlertError('Enter a fragrance name to monitor.')
      return
    }
    const parsedTarget = Number(targetValue)
    if (!targetValue || Number.isNaN(parsedTarget) || parsedTarget <= 0) {
      setAlertError(
        condition === 'below-price'
          ? 'Enter a positive target price.'
          : 'Enter a valid percentage drop (e.g. 15).',
      )
      return
    }
    if (condition === 'percent-drop' && parsedTarget > 95) {
      setAlertError('Percentage drop must be 95% or less.')
      return
    }
    if (!notifyEmail && !notifyWebsite) {
      setAlertError('Select at least one notification channel (Email or Website).')
      return
    }

    await addAlertRule({
      perfumeQuery: perfumeQuery.trim(),
      brand: brand.trim() || 'Any Brand',
      variant,
      sizeMl: sizeMl ? Number(sizeMl) : null,
      condition,
      targetValue: parsedTarget,
      currency: 'USD',
      notifyEmail,
      notifyWebsite,
      active: true,
    })

    setPerfumeQuery('')
    setBrand('')
    setTargetValue('')
  }

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-8 py-12 space-y-8">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-5 pb-8 border-b border-[#E8DFD3]">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6F56]">
            Monitoring Dashboard
          </p>
          <h1 className="mt-2 font-editorial text-4xl sm:text-5xl font-medium text-[#2C221B]">
            {user ? `Welcome back, ${user.fullName}` : 'Your Fragrance Workspace'}
          </h1>
          <p className="mt-2 text-[14px] text-[#786A5E]">
            Manage your three shopping website URLs, price-drop alert rules, and notification
            preferences in one quiet space.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link
            to="/identify"
            className="inline-flex items-center gap-2 rounded-full bg-[#4A382B] px-4.5 py-2.5 text-[12.5px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] transition-colors"
          >
            <Camera className="h-3.5 w-3.5" />
            Scan Bottle
          </Link>
          <Link
            to="/compare"
            className="inline-flex items-center gap-2 rounded-full border border-[#D6C7B5] bg-white px-4.5 py-2.5 text-[12.5px] font-medium text-[#2C221B] hover:border-[#8C6F56] transition-colors"
          >
            <Scale className="h-3.5 w-3.5 text-[#8C6F56]" />
            Compare Prices
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          {
            label: 'Shopping Websites',
            value: `${configuredStoreCount} / 3`,
            hint: configuredStoreCount === 3 ? 'All slots filled' : 'Add remaining URLs below',
            icon: Globe,
          },
          {
            label: 'Tracked Perfumes',
            value: String(perfumes.length),
            hint: backendStatus === 'connected' ? 'Synced from FastAPI' : 'Stage 2 backend pending',
            icon: ShieldCheck,
          },
          {
            label: 'Price-Drop Alerts',
            value: String(alerts.filter((a) => a.active).length),
            hint: alerts.length > 0 ? `${alerts.length} total configured` : 'No rules created yet',
            icon: BellRing,
          },
          {
            label: 'Unread Notifications',
            value: String(unreadCount),
            hint: 'Email & website channels',
            icon: Bell,
          },
        ].map(({ label, value, hint, icon: Icon }) => (
          <div
            key={label}
            className="rounded-2xl border border-[#E8DFD3] bg-white p-5 shadow-editorial"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-[12px] font-medium text-[#786A5E]">{label}</span>
              <span className="flex h-8 w-8 items-center justify-center rounded-full border border-[#E8DFD3] bg-[#FAF8F5] text-[#8C6F56]">
                <Icon className="h-3.5 w-3.5" />
              </span>
            </div>
            <p className="mt-3 font-editorial text-3xl sm:text-4xl font-semibold text-[#2C221B] tabular-nums">
              {value}
            </p>
            <p className="mt-1 text-[11.5px] text-[#9A8774]">{hint}</p>
          </div>
        ))}
      </div>

      {/* Three Shopping Websites URL Manager */}
      <StoreUrlManager />

      {/* Alerts & Notifications Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Alert Rule Builder */}
        <section className="lg:col-span-7 rounded-2xl border border-[#E8DFD3] bg-white p-6 shadow-editorial">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[#2C221B]">
                Price-Drop Alerts
              </h2>
              <p className="mt-1 text-[13px] text-[#786A5E]">
                Get notified via email and website notifications when a verified price drops.
              </p>
            </div>
            <StatusBadge tone={backendStatus === 'connected' ? 'sage' : 'amber'}>
              {backendStatus === 'connected' ? 'Live Monitoring' : 'Local Draft Rules'}
            </StatusBadge>
          </div>

          <form
            onSubmit={handleCreateAlert}
            className="rounded-xl border border-[#E8DFD3] bg-[#FAF8F5]/80 p-4.5 space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="alert-perfume" className="block text-[11.5px] font-medium text-[#786A5E] mb-1">
                  Perfume Name
                </label>
                <input
                  id="alert-perfume"
                  type="text"
                  value={perfumeQuery}
                  onChange={(e) => setPerfumeQuery(e.target.value)}
                  placeholder="e.g. Tam Dao, Blanche..."
                  className="w-full rounded-lg border border-[#D6C7B5] bg-white px-3 py-2 text-[13px] text-[#2C221B] placeholder:text-[#B0A191] focus:border-[#8C6F56] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="alert-brand" className="block text-[11.5px] font-medium text-[#786A5E] mb-1">
                  Brand (optional)
                </label>
                <input
                  id="alert-brand"
                  type="text"
                  value={brand}
                  onChange={(e) => setBrand(e.target.value)}
                  placeholder="e.g. Diptyque"
                  className="w-full rounded-lg border border-[#D6C7B5] bg-white px-3 py-2 text-[13px] text-[#2C221B] placeholder:text-[#B0A191] focus:border-[#8C6F56] focus:outline-none"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div>
                <label htmlFor="alert-variant" className="block text-[11.5px] font-medium text-[#786A5E] mb-1">
                  Variant
                </label>
                <select
                  id="alert-variant"
                  value={variant}
                  onChange={(e) => setVariant(e.target.value as ConcentrationVariant | 'Any')}
                  className="w-full rounded-lg border border-[#D6C7B5] bg-white px-2.5 py-2 text-[13px] text-[#2C221B] focus:border-[#8C6F56] focus:outline-none"
                >
                  <option value="Any">Any</option>
                  <option value="EDP">EDP</option>
                  <option value="EDT">EDT</option>
                  <option value="Parfum">Parfum</option>
                  <option value="Extrait">Extrait</option>
                  <option value="Cologne">Cologne</option>
                </select>
              </div>
              <div>
                <label htmlFor="alert-size" className="block text-[11.5px] font-medium text-[#786A5E] mb-1">
                  Bottle Size
                </label>
                <select
                  id="alert-size"
                  value={sizeMl}
                  onChange={(e) => setSizeMl(e.target.value)}
                  className="w-full rounded-lg border border-[#D6C7B5] bg-white px-2.5 py-2 text-[13px] text-[#2C221B] focus:border-[#8C6F56] focus:outline-none"
                >
                  <option value="30">30 ml</option>
                  <option value="50">50 ml</option>
                  <option value="75">75 ml</option>
                  <option value="100">100 ml</option>
                  <option value="200">200 ml</option>
                </select>
              </div>
              <div>
                <label htmlFor="alert-cond" className="block text-[11.5px] font-medium text-[#786A5E] mb-1">
                  Trigger
                </label>
                <select
                  id="alert-cond"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value as 'below-price' | 'percent-drop')}
                  className="w-full rounded-lg border border-[#D6C7B5] bg-white px-2.5 py-2 text-[13px] text-[#2C221B] focus:border-[#8C6F56] focus:outline-none"
                >
                  <option value="below-price">Below ($)</option>
                  <option value="percent-drop">% Drop</option>
                </select>
              </div>
              <div>
                <label htmlFor="alert-target" className="block text-[11.5px] font-medium text-[#786A5E] mb-1">
                  {condition === 'below-price' ? 'Target ($)' : 'Drop (%)'}
                </label>
                <input
                  id="alert-target"
                  type="number"
                  min="1"
                  step="any"
                  value={targetValue}
                  onChange={(e) => setTargetValue(e.target.value)}
                  placeholder={condition === 'below-price' ? '150' : '15'}
                  className="w-full rounded-lg border border-[#D6C7B5] bg-white px-3 py-2 text-[13px] text-[#2C221B] tabular-nums placeholder:text-[#B0A191] focus:border-[#8C6F56] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-4 text-[12.5px] text-[#4A382B]">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D6C7B5] accent-[#4A382B]"
                  />
                  <Mail className="h-3.5 w-3.5 text-[#8C6F56]" />
                  Email alert
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={notifyWebsite}
                    onChange={(e) => setNotifyWebsite(e.target.checked)}
                    className="h-4 w-4 rounded border-[#D6C7B5] accent-[#4A382B]"
                  />
                  <Bell className="h-3.5 w-3.5 text-[#8C6F56]" />
                  Website notification
                </label>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-full bg-[#4A382B] px-4.5 py-2 text-[12.5px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Save Alert Rule
              </button>
            </div>

            {alertError && (
              <p className="text-[12px] font-medium text-[#944F44]">{alertError}</p>
            )}
          </form>

          {/* Saved Alert Rules */}
          <div className="mt-5 space-y-2.5">
            {alerts.length > 0 ? (
              alerts.map((rule) => (
                <div
                  key={rule.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E8DFD3] bg-white px-4 py-3"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13.5px] font-medium text-[#2C221B]">
                        {rule.perfumeQuery}
                      </p>
                      <StatusBadge tone="outline">
                        {rule.variant} &middot; {rule.sizeMl ? `${rule.sizeMl}ml` : 'Any size'}
                      </StatusBadge>
                      {rule.syncSource === 'local-draft' && (
                        <StatusBadge tone="amber">Local Draft</StatusBadge>
                      )}
                    </div>
                    <p className="mt-1 text-[12px] text-[#786A5E]">
                      {rule.brand} &middot; Trigger:{' '}
                      <span className="font-medium text-[#4A382B] tabular-nums">
                        {rule.condition === 'below-price'
                          ? `Below ${formatCurrency(rule.targetValue, rule.currency)}`
                          : `${rule.targetValue}% price drop`}
                      </span>{' '}
                      &middot;{' '}
                      {[rule.notifyEmail ? 'Email' : null, rule.notifyWebsite ? 'Website' : null]
                        .filter(Boolean)
                        .join(' + ')}
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleAlertRule(rule.id)}
                      className={`rounded-full px-3 py-1 text-[11.5px] font-medium border transition-colors ${
                        rule.active
                          ? 'border-[#D3E0D5] bg-[#EEF3EF] text-[#3F5945]'
                          : 'border-[#E8DFD3] bg-[#FAF8F5] text-[#786A5E]'
                      }`}
                    >
                      {rule.active ? 'Active' : 'Paused'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void removeAlertRule(rule.id)}
                      aria-label={`Delete alert for ${rule.perfumeQuery}`}
                      className="rounded-lg p-1.5 text-[#9A8774] hover:text-[#944F44] transition-colors"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <p className="rounded-xl border border-dashed border-[#D6C7B5] bg-[#FAF8F5] px-4 py-6 text-center text-[13px] text-[#786A5E]">
                No alert rules saved yet. Create one above to prepare your Stage 2 price-drop
                monitoring rules.
              </p>
            )}
          </div>
        </section>

        {/* Notifications Inbox */}
        <section
          id="notifications"
          className="lg:col-span-5 rounded-2xl border border-[#E8DFD3] bg-white p-6 shadow-editorial"
        >
          <div className="flex items-center justify-between gap-2 mb-5">
            <div>
              <h2 className="font-editorial text-2xl font-medium text-[#2C221B]">
                Notifications
              </h2>
              <p className="mt-1 text-[13px] text-[#786A5E]">
                In-app feed &amp; email delivery status.
              </p>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={markAllNotificationsRead}
                className="inline-flex items-center gap-1 text-[12px] font-medium text-[#8C6F56] hover:text-[#2C221B]"
              >
                <CheckCheck className="h-3.5 w-3.5" />
                Mark all read
              </button>
            )}
          </div>

          {notifications.length > 0 ? (
            <div className="space-y-2.5">
              {notifications.map((note) => (
                <button
                  key={note.id}
                  type="button"
                  onClick={() => void markNotificationRead(note.id)}
                  className={`w-full text-left rounded-xl border p-3.5 transition-colors ${
                    note.read
                      ? 'border-[#E8DFD3] bg-white'
                      : 'border-[#D6C7B5] bg-[#F8F2E6]/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[13px] font-medium text-[#2C221B]">{note.title}</span>
                    {!note.read && <span className="h-2 w-2 rounded-full bg-[#8C6F56]" />}
                  </div>
                  <p className="mt-1 text-[12px] text-[#6E6054]">{note.message}</p>
                </button>
              ))}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-[#D6C7B5] bg-[#FAF8F5] px-5 py-10 text-center">
              <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full border border-[#E8DFD3] bg-white text-[#8C6F56]">
                <Bell className="h-4.5 w-4.5" />
              </div>
              <p className="mt-3 text-[13.5px] font-medium text-[#2C221B]">
                You are all caught up
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-[#786A5E]">
                Price-drop website notifications and email delivery logs will appear here once
                SMTP/email credentials and retailer checks run in Stage 2.
              </p>
            </div>
          )}

          <div className="mt-5 rounded-xl border border-[#E8DFD3] bg-[#F2ECE4]/60 p-4 text-[12px] leading-relaxed text-[#6E6054]">
            <strong className="text-[#2C221B]">Email Delivery Setup:</strong> Requires SMTP
            credentials or an email API key (Resend, SendGrid, or AWS SES) in
            <code className="mx-1 rounded bg-white/80 px-1.5 py-0.5 text-[11px]">backend/.env</code>.
          </div>
        </section>
      </div>

      {/* Price History Chart */}
      <PriceHistoryChart data={[]} stores={stores} />
    </div>
  )
}
