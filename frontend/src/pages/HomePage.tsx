import { Link } from 'react-router-dom'
import {
  ArrowRight,
  Camera,
  BellRing,
  Globe,
  Layers,
  LineChart,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { StatusBadge } from '../components/StatusBadge'

const WORKFLOW_STEPS = [
  {
    number: '01',
    title: 'Upload a bottle image',
    description:
      'Drop a clear photo of any perfume bottle or box. Client-side validation prepares JPG, PNG, or WebP files securely for analysis.',
  },
  {
    number: '02',
    title: 'AI brand & variant match',
    description:
      'Server-side Vision AI extracts the fragrance house, line, concentration (EDP, EDT, Parfum, Extrait), and visible bottle volume.',
  },
  {
    number: '03',
    title: 'Track three store URLs',
    description:
      'Register up to three shopping websites you trust. Each store receives its own dedicated price slot and authorization check.',
  },
  {
    number: '04',
    title: 'Lowest price & drop alerts',
    description:
      'Compare identical bottle sizes side by side, inspect real historical price curves, and receive email or website notifications on drops.',
  },
]

const CAPABILITIES = [
  {
    icon: Layers,
    title: 'Exact Variant Matching',
    description:
      'Matches fragrances strictly by brand, concentration, and ml volume so a 50ml EDT is never confused with a 100ml EDP.',
  },
  {
    icon: Globe,
    title: 'Three Independent Stores',
    description:
      'Configure your own trio of shopping websites and inspect separate verified prices, currencies, and stock availability.',
  },
  {
    icon: LineChart,
    title: 'Verified Price History',
    description:
      'Every scheduled backend check appends a timestamped snapshot so you can separate true lows from seasonal markups.',
  },
  {
    icon: BellRing,
    title: 'Email & In-App Alerts',
    description:
      'Define target prices or percentage drops and choose email alerts, website notifications, or both.',
  },
]

export function HomePage() {
  const { configuredStoreCount, backendStatus } = useApp()

  return (
    <div className="bg-[#FAF8F5]">
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-[#E8DFD3]">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 py-14 lg:py-22">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-center">
            <div className="lg:col-span-6 space-y-7">
              <div className="flex flex-wrap items-center gap-2.5">
                <StatusBadge tone="neutral">
                  <Sparkles className="h-3 w-3 text-[#8C6F56]" />
                  AI-Powered Fragrance Intelligence
                </StatusBadge>
                <StatusBadge tone={backendStatus === 'connected' ? 'sage' : 'amber'} dot>
                  {backendStatus === 'connected' ? 'Backend Live' : 'Stage 1 Frontend Active'}
                </StatusBadge>
              </div>

              <h1 className="font-editorial text-[46px] sm:text-[58px] lg:text-[64px] font-medium leading-[1.03] tracking-[-0.02em] text-[#2C221B]">
                Every bottle.
                <br />
                Every verified price.
                <br />
                <span className="italic font-normal text-[#8C6F56]">Quietly monitored.</span>
              </h1>

              <p className="max-w-lg text-[15.5px] leading-[1.7] text-[#66594E]">
                Upload a photo to identify any fragrance, compare exact matches across your three
                chosen shopping websites, track real historical prices, and get alerted the moment
                a bottle drops below your target.
              </p>

              <div className="flex flex-wrap items-center gap-3.5 pt-1">
                <Link
                  to="/identify"
                  className="inline-flex items-center gap-2 rounded-full bg-[#4A382B] px-6 py-3 text-[13.5px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] transition-colors shadow-editorial"
                >
                  <Camera className="h-4 w-4" />
                  Identify a Perfume
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-full border border-[#D6C7B5] bg-white px-6 py-3 text-[13.5px] font-medium text-[#2C221B] hover:border-[#8C6F56] transition-colors"
                >
                  Open Dashboard
                  <ArrowRight className="h-4 w-4 text-[#8C6F56]" />
                </Link>
              </div>

              <div className="grid grid-cols-3 gap-6 pt-6 border-t border-[#E8DFD3] max-w-md">
                <div>
                  <p className="font-editorial text-2xl font-semibold text-[#2C221B] tabular-nums">
                    {configuredStoreCount} / 3
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#786A5E]">Store URLs saved</p>
                </div>
                <div>
                  <p className="font-editorial text-2xl font-semibold text-[#2C221B]">
                    Exact
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#786A5E]">Brand · Variant · ml</p>
                </div>
                <div>
                  <p className="font-editorial text-2xl font-semibold text-[#2C221B]">
                    Zero
                  </p>
                  <p className="mt-0.5 text-[11.5px] text-[#786A5E]">Fake live prices</p>
                </div>
              </div>
            </div>

            <div className="lg:col-span-6">
              <div className="relative mx-auto max-w-xl lg:max-w-none">
                <div className="overflow-hidden rounded-[28px] border border-[#E8DFD3] bg-[#F2ECE4] shadow-editorial aspect-[16/11]">
                  <img
                    src="/images/hero-bottle.jpg"
                    alt="Minimal clear glass perfume bottle on a travertine stone plinth against warm white plaster"
                    className="h-full w-full object-cover object-center"
                  />
                </div>
                <div className="mt-4 sm:mt-0 sm:absolute sm:bottom-5 sm:left-5 sm:right-5 rounded-2xl border border-[#E8DFD3] bg-white/92 backdrop-blur-md p-4 shadow-editorial">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-[#8C6F56]">
                        Comparison Schema Preview
                      </p>
                      <p className="mt-0.5 text-[13.5px] font-medium text-[#2C221B]">
                        Brand &middot; Concentration &middot; Bottle Volume
                      </p>
                    </div>
                    <StatusBadge tone="amber" dot>
                      Awaiting Authorized Feeds
                    </StatusBadge>
                  </div>
                  <div className="mt-3 grid grid-cols-3 gap-2">
                    {[1, 2, 3].map((slot) => (
                      <div
                        key={slot}
                        className="rounded-lg border border-[#E8DFD3] bg-[#FAF8F5] px-2.5 py-2"
                      >
                        <p className="text-[10.5px] text-[#786A5E]">Store {slot}</p>
                        <p className="mt-0.5 text-[12.5px] font-medium text-[#4A382B] tabular-nums">
                          — Pending API
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-[#E8DFD3] bg-white">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 py-20">
          <div className="max-w-2xl">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6F56]">
              The Workflow
            </p>
            <h2 className="mt-3 font-editorial text-4xl sm:text-[42px] font-medium leading-tight text-[#2C221B]">
              Designed for calm, accurate comparison.
            </h2>
          </div>

          <div className="mt-12 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {WORKFLOW_STEPS.map((step) => (
              <div
                key={step.number}
                className="flex flex-col rounded-2xl border border-[#E8DFD3] bg-[#FAF8F5] p-6 shadow-card-hover"
              >
                <span className="font-editorial text-3xl italic text-[#B59B82] tabular-nums">
                  {step.number}
                </span>
                <h3 className="mt-4 font-editorial text-2xl font-medium text-[#2C221B]">
                  {step.title}
                </h3>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-[#6E6054]">
                  {step.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Capabilities + Editorial Duo */}
      <section className="mx-auto max-w-7xl px-5 sm:px-8 py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-5">
            <div className="overflow-hidden rounded-[26px] border border-[#E8DFD3] bg-[#F2ECE4] shadow-editorial aspect-[4/5]">
              <img
                src="/images/editorial-duo.jpg"
                alt="Two minimalist amber glass fragrance bottles in different sizes on cream linen"
                className="h-full w-full object-cover object-center"
              />
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#8C6F56]">
              Precision Built-In
            </p>
            <h2 className="mt-3 font-editorial text-4xl sm:text-[42px] font-medium leading-tight text-[#2C221B]">
              Compare the right bottle, every time.
            </h2>
            <p className="mt-4 text-[14.5px] leading-relaxed text-[#6E6054] max-w-xl">
              Fragrance pricing varies dramatically between 30ml, 50ml, 100ml, and concentrations
              such as EDT, EDP, and Extrait. PerfumeLens enforces normalized matching before any
              price comparison is surfaced.
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {CAPABILITIES.map(({ icon: Icon, title, description }) => (
                <div
                  key={title}
                  className="rounded-2xl border border-[#E8DFD3] bg-white p-5 shadow-card-hover"
                >
                  <div className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFD3] bg-[#FAF8F5] text-[#8C6F56]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <h3 className="mt-4 font-editorial text-xl font-medium text-[#2C221B]">
                    {title}
                  </h3>
                  <p className="mt-1.5 text-[13px] leading-relaxed text-[#786A5E]">
                    {description}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Transparent Integrations Band */}
      <section className="border-t border-[#E8DFD3] bg-[#F2ECE4]/70">
        <div className="mx-auto max-w-7xl px-5 sm:px-8 py-16">
          <div className="rounded-3xl border border-[#D6C7B5] bg-white p-8 sm:p-10 shadow-editorial">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-2xl">
                <div className="inline-flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C6F56]">
                  <ShieldCheck className="h-4 w-4" />
                  Transparent Architecture &middot; No Fake Live Data
                </div>
                <h2 className="mt-3 font-editorial text-3xl sm:text-4xl font-medium text-[#2C221B]">
                  Built to plug directly into authorized data sources.
                </h2>
                <p className="mt-3 text-[14px] leading-relaxed text-[#6E6054]">
                  This Stage 1 build delivers the complete responsive frontend, forms, validation,
                  upload flow, and typed API client. Real-time retail prices, AI photo recognition,
                  user accounts, and email alerts activate in Stage 2 with our Python FastAPI
                  backend and your configured API keys or approved retailer feeds.
                </p>
              </div>
              <div className="flex flex-wrap gap-3 shrink-0">
                <Link
                  to="/integrations"
                  className="inline-flex items-center gap-2 rounded-full bg-[#4A382B] px-5.5 py-2.5 text-[13px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] transition-colors"
                >
                  Inspect Required APIs
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-2 rounded-full border border-[#D6C7B5] bg-[#FAF8F5] px-5.5 py-2.5 text-[13px] font-medium text-[#2C221B] hover:border-[#8C6F56] transition-colors"
                >
                  Configure 3 URLs
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  )
}
