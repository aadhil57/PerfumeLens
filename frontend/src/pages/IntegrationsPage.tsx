import { RefreshCw, CheckCircle2, KeyRound, ShieldAlert, Clock, Server } from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { INTEGRATION_REQUIREMENTS } from '../lib/integrations'
import { StatusBadge } from '../components/StatusBadge'
import { formatRelativeDate } from '../lib/validators'
import type { IntegrationState } from '../types/perfume'

function renderStateBadge(state: IntegrationState, isBackendConnected: boolean) {
  if (state === 'planned-stage-2' && isBackendConnected) {
    return (
      <StatusBadge tone="sage" dot>
        Connected
      </StatusBadge>
    )
  }
  switch (state) {
    case 'connected':
      return (
        <StatusBadge tone="sage" dot>
          Connected
        </StatusBadge>
      )
    case 'requires-api-key':
      return (
        <StatusBadge tone="amber" dot>
          API Key Required
        </StatusBadge>
      )
    case 'requires-authorization':
      return (
        <StatusBadge tone="terracotta" dot>
          Authorized Access Required
        </StatusBadge>
      )
    case 'planned-stage-2':
      return (
        <StatusBadge tone="neutral" dot>
          Stage 2 Setup
        </StatusBadge>
      )
    default:
      return <StatusBadge tone="outline">Disconnected</StatusBadge>
  }
}

export function IntegrationsPage() {
  const { apiBaseUrl, backendStatus, lastHealthCheck, checkBackendHealth } = useApp()

  return (
    <div className="mx-auto max-w-7xl px-5 sm:px-8 py-12 space-y-8">
      {/* Header */}
      <div className="pb-8 border-b border-[#E8DFD3] flex flex-col md:flex-row md:items-end justify-between gap-5">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6F56]">
            API &amp; Authorized Sources
          </p>
          <h1 className="mt-2 font-editorial text-4xl sm:text-5xl font-medium text-[#2C221B]">
            Integrations &amp; Setup Status
          </h1>
          <p className="mt-2.5 max-w-2xl text-[14px] text-[#786A5E]">
            PerfumeLens never fabricates live retail prices or hides external requirements. Every
            integration below lists the exact API access, authorization, or environment variable
            needed before Stage 2 goes live.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void checkBackendHealth()}
          disabled={backendStatus === 'checking'}
          className="inline-flex items-center gap-2 rounded-full bg-[#4A382B] px-5 py-2.5 text-[13px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] disabled:opacity-60 transition-colors shrink-0"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${backendStatus === 'checking' ? 'animate-spin' : ''}`} />
          Re-check Backend
        </button>
      </div>

      {/* Live Health Card */}
      <div className="rounded-2xl border border-[#D6C7B5] bg-white p-6 shadow-editorial">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 items-center justify-center rounded-full border border-[#E8DFD3] bg-[#FAF8F5] text-[#8C6F56] shrink-0">
              <Server className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="font-editorial text-2xl font-medium text-[#2C221B]">
                  FastAPI Health Probe
                </h2>
                <StatusBadge
                  tone={
                    backendStatus === 'connected'
                      ? 'sage'
                      : backendStatus === 'checking'
                        ? 'outline'
                        : 'amber'
                  }
                  dot
                >
                  {backendStatus === 'connected'
                    ? 'Online'
                    : backendStatus === 'checking'
                      ? 'Checking...'
                      : 'Not Running (Expected in Stage 1)'}
                </StatusBadge>
              </div>
              <p className="mt-1 text-[13px] text-[#786A5E]">
                Target endpoint:{' '}
                <code className="rounded bg-[#F2ECE4] px-1.5 py-0.5 text-[12px] text-[#4A382B]">
                  {apiBaseUrl}/health
                </code>
              </p>
              <p className="mt-1 text-[12px] text-[#9A8774] inline-flex items-center gap-1.5">
                <Clock className="h-3.5 w-3.5" />
                Last checked: {formatRelativeDate(lastHealthCheck)}
              </p>
            </div>
          </div>

          <div className="rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] px-4 py-3 text-[12px] text-[#6E6054] max-w-sm">
            {backendStatus === 'connected' ? (
              <span className="inline-flex items-center gap-2 text-[#3F5945] font-medium">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                Frontend is communicating with the live FastAPI server.
              </span>
            ) : (
              <span>
                The frontend runs cleanly on its own in Stage 1. The Python FastAPI server is
                planned for Stage 2 after you confirm this stage.
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Requirements Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {INTEGRATION_REQUIREMENTS.map((item) => {
          const Icon =
            item.state === 'requires-authorization'
              ? ShieldAlert
              : item.state === 'requires-api-key'
                ? KeyRound
                : Server

          return (
            <article
              key={item.id}
              className="flex flex-col rounded-2xl border border-[#E8DFD3] bg-white p-6 shadow-card-hover"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFD3] bg-[#FAF8F5] text-[#8C6F56] shrink-0">
                    <Icon className="h-4 w-4" />
                  </span>
                  <div>
                    <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#9A8774]">
                      {item.category} &middot; {item.stage}
                    </p>
                    <h3 className="font-editorial text-2xl font-medium text-[#2C221B] leading-tight">
                      {item.name}
                    </h3>
                  </div>
                </div>
                {renderStateBadge(item.state, item.id === 'fastapi-backend' && backendStatus === 'connected')}
              </div>

              <p className="mt-3.5 text-[13.5px] leading-relaxed text-[#6E6054]">
                {item.description}
              </p>

              <div className="mt-4 rounded-xl border border-[#E8DFD3] bg-[#FAF8F5] p-3.5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8C6F56]">
                  Required Access / Permission
                </p>
                <p className="mt-1 text-[12.5px] leading-relaxed text-[#4A382B]">
                  {item.requiredAccess}
                </p>
              </div>

              <div className="mt-4 flex flex-wrap gap-1.5">
                {item.envVariables.map((envVar) => (
                  <code
                    key={envVar}
                    className="rounded-md border border-[#E8DFD3] bg-[#F2ECE4]/70 px-2 py-0.5 text-[11px] font-medium text-[#4A382B]"
                  >
                    {envVar}
                  </code>
                ))}
              </div>

              <p className="mt-auto pt-4 text-[12px] text-[#786A5E]">{item.documentationHint}</p>
            </article>
          )
        })}
      </div>
    </div>
  )
}
