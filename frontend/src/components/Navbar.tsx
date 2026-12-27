import { useState } from 'react'
import { Link, NavLink, useLocation } from 'react-router-dom'
import { Menu, X, Bell, LogOut } from 'lucide-react'
import { useApp } from '../contexts/AppContext'
import { Logo } from './Logo'
import { StatusBadge } from './StatusBadge'

const NAV_ITEMS = [
  { to: '/catalogue', label: 'Catalogue' },
  { to: '/compare', label: 'Compare' },
  { to: '/identify', label: 'AI Identify' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/integrations', label: 'Integrations' },
]

export function Navbar() {
  const { backendStatus, user, signOut, unreadCount } = useApp()
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()

  const apiBadge =
    backendStatus === 'connected' ? (
      <StatusBadge tone="sage" dot>
        API Connected
      </StatusBadge>
    ) : backendStatus === 'checking' ? (
      <StatusBadge tone="outline" dot>
        Checking API
      </StatusBadge>
    ) : (
      <StatusBadge tone="amber" dot>
        Stage 1 · API Offline
      </StatusBadge>
    )

  return (
    <header className="sticky top-0 z-40 border-b border-[#E8DFD3]/90 bg-[#FAF8F5]/90 backdrop-blur-md">
      <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link to="/" className="shrink-0 focus:outline-none">
          <Logo />
        </Link>

        <nav className="hidden lg:flex items-center gap-7" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `relative text-[13.5px] font-medium transition-colors py-1 ${
                  isActive
                    ? 'text-[#2C221B] after:absolute after:inset-x-0 after:-bottom-[2px] after:h-[1.5px] after:bg-[#8C6F56]'
                    : 'text-[#786A5E] hover:text-[#2C221B]'
                }`
              }
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="hidden lg:flex items-center gap-3.5">
          <Link to="/integrations" title="View backend & API integration status">
            {apiBadge}
          </Link>

          <Link
            to="/dashboard#notifications"
            className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFD3] bg-white text-[#4A382B] hover:border-[#C7B59F] transition-colors"
            aria-label="Notifications"
          >
            <Bell className="h-4 w-4" />
            {unreadCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#8C6F56] px-1 text-[10px] font-semibold text-white">
                {unreadCount}
              </span>
            )}
          </Link>

          {user ? (
            <div className="flex items-center gap-2.5 pl-1">
              <span className="text-[13px] font-medium text-[#4A382B] max-w-[120px] truncate">
                {user.fullName}
              </span>
              <button
                type="button"
                onClick={signOut}
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E8DFD3] bg-white text-[#786A5E] hover:text-[#2C221B] hover:border-[#C7B59F] transition-colors"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <Link
                to="/auth?mode=login"
                className="px-3.5 py-2 text-[13px] font-medium text-[#4A382B] hover:text-[#2C221B] transition-colors"
              >
                Sign in
              </Link>
              <Link
                to="/auth?mode=register"
                className="rounded-full bg-[#4A382B] px-4.5 py-2 text-[13px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] transition-colors"
              >
                Create account
              </Link>
            </div>
          )}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          className="flex lg:hidden h-10 w-10 items-center justify-center rounded-full border border-[#E8DFD3] bg-white text-[#2C221B]"
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-4.5 w-4.5" /> : <Menu className="h-4.5 w-4.5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E8DFD3] bg-[#FAF8F5] px-5 py-5">
          <div className="flex flex-col gap-1">
            {NAV_ITEMS.map((item) => {
              const active = location.pathname === item.to
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  onClick={() => setMobileOpen(false)}
                  className={`rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                    active ? 'bg-[#F2ECE4] text-[#2C221B]' : 'text-[#786A5E] hover:bg-[#F2ECE4]/60'
                  }`}
                >
                  {item.label}
                </Link>
              )
            })}
          </div>

          <div className="mt-4 pt-4 border-t border-[#E8DFD3] flex flex-col gap-3">
            <Link to="/integrations" onClick={() => setMobileOpen(false)}>
              {apiBadge}
            </Link>
            {user ? (
              <button
                type="button"
                onClick={() => {
                  signOut()
                  setMobileOpen(false)
                }}
                className="w-full rounded-full border border-[#D6C7B5] bg-white px-4 py-2.5 text-sm font-medium text-[#4A382B]"
              >
                Sign out ({user.fullName})
              </button>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <Link
                  to="/auth?mode=login"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-full border border-[#D6C7B5] bg-white px-4 py-2.5 text-center text-sm font-medium text-[#4A382B]"
                >
                  Sign in
                </Link>
                <Link
                  to="/auth?mode=register"
                  onClick={() => setMobileOpen(false)}
                  className="rounded-full bg-[#4A382B] px-4 py-2.5 text-center text-sm font-medium text-[#FAF8F5]"
                >
                  Create account
                </Link>
              </div>
            )}
          </div>
        </div>
      )}
    </header>
  )
}
