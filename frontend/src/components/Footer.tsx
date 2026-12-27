import { Link } from 'react-router-dom'
import { Logo } from './Logo'

export function Footer() {
  return (
    <footer className="border-t border-[#E8DFD3] bg-[#F2ECE4]/60 mt-auto">
      <div className="mx-auto max-w-7xl px-5 sm:px-8 py-14">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-10">
          <div className="md:col-span-5">
            <Logo compact />
            <p className="mt-4 max-w-sm text-[13.5px] leading-relaxed text-[#786A5E]">
              AI-assisted perfume price comparison and monitoring across your three chosen
              shopping websites. Built for accuracy by brand, concentration, and bottle size —
              with zero fabricated prices.
            </p>
          </div>

          <div className="md:col-span-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C6F56]">
              Explore
            </p>
            <ul className="mt-4 space-y-2.5 text-[13.5px] text-[#4A382B]">
              <li><Link to="/catalogue" className="hover:text-[#8C6F56] transition-colors">Catalogue</Link></li>
              <li><Link to="/compare" className="hover:text-[#8C6F56] transition-colors">Price Compare</Link></li>
              <li><Link to="/identify" className="hover:text-[#8C6F56] transition-colors">AI Identifier</Link></li>
              <li><Link to="/dashboard" className="hover:text-[#8C6F56] transition-colors">Dashboard</Link></li>
            </ul>
          </div>

          <div className="md:col-span-2">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C6F56]">
              Account
            </p>
            <ul className="mt-4 space-y-2.5 text-[13.5px] text-[#4A382B]">
              <li><Link to="/auth?mode=login" className="hover:text-[#8C6F56] transition-colors">Sign in</Link></li>
              <li><Link to="/auth?mode=register" className="hover:text-[#8C6F56] transition-colors">Register</Link></li>
              <li><Link to="/integrations" className="hover:text-[#8C6F56] transition-colors">API Status</Link></li>
            </ul>
          </div>

          <div className="md:col-span-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#8C6F56]">
              Data Integrity
            </p>
            <p className="mt-4 text-[13px] leading-relaxed text-[#786A5E]">
              Live pricing, AI identification, and email alerts activate in Stage 2 once the
              FastAPI backend and authorized data sources are connected.
            </p>
          </div>
        </div>

        <div className="mt-12 pt-6 border-t border-[#E8DFD3] flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-[12px] text-[#786A5E]">
          <p>&copy; {new Date().getFullYear()} PerfumeLens. Stage 1 Frontend Build.</p>
          <p>White &middot; Beige &middot; Soft Brown Editorial Workspace</p>
        </div>
      </div>
    </footer>
  )
}
