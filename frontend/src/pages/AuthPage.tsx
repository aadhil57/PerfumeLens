import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams, Link } from 'react-router-dom'
import { Eye, EyeOff, ArrowRight, AlertCircle } from 'lucide-react'
import { apiClient, ApiError } from '../lib/api'
import { getPasswordStrength, validateEmail } from '../lib/validators'
import { useApp } from '../contexts/AppContext'
import { StatusBadge } from '../components/StatusBadge'

export function AuthPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const navigate = useNavigate()
  const { setAuthSession, backendStatus } = useApp()

  const initialMode = searchParams.get('mode') === 'register' ? 'register' : 'login'
  const [mode, setMode] = useState<'login' | 'register'>(initialMode)

  const [fullName, setFullName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)

  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const paramMode = searchParams.get('mode') === 'register' ? 'register' : 'login'
    setMode(paramMode)
    setError(null)
  }, [searchParams])

  const switchMode = (next: 'login' | 'register') => {
    setMode(next)
    setSearchParams({ mode: next })
    setError(null)
  }

  const strength = getPasswordStrength(password)

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError(null)

    if (mode === 'register' && fullName.trim().length < 2) {
      setError('Enter your full name (at least 2 characters).')
      return
    }
    if (!validateEmail(email)) {
      setError('Enter a valid email address.')
      return
    }
    if (password.length < 8) {
      setError('Password must be at least 8 characters long.')
      return
    }
    if (mode === 'register' && password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setSubmitting(true)
    try {
      const response =
        mode === 'register'
          ? await apiClient.register({ fullName: fullName.trim(), email: email.trim(), password })
          : await apiClient.login({ email: email.trim(), password })

      setAuthSession(response.accessToken, response.user)
      navigate('/dashboard')
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message)
      } else {
        setError('Unable to complete authentication right now.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-5 sm:px-8 py-12 lg:py-16">
      <div className="grid grid-cols-1 lg:grid-cols-12 overflow-hidden rounded-3xl border border-[#E8DFD3] bg-white shadow-editorial">
        {/* Editorial Imagery Column */}
        <div className="hidden lg:block lg:col-span-5 relative bg-[#F2ECE4]">
          <img
            src="/images/editorial-duo.jpg"
            alt="Minimal amber glass perfume bottles on cream linen"
            className="h-full w-full object-cover object-center"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#2C221B]/72 via-[#2C221B]/18 to-transparent" />
          <div className="absolute bottom-8 left-8 right-8 text-[#FAF8F5]">
            <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#E8DFD3]">
              PerfumeLens Account
            </p>
            <h2 className="mt-2 font-editorial text-3xl font-medium leading-tight">
              Keep your three stores and drop alerts quietly in sync.
            </h2>
            <p className="mt-2.5 text-[13px] leading-relaxed text-[#E8DFD3]/90">
              Backed by Argon2/bcrypt password hashing and JWT sessions in the Stage 2 FastAPI
              backend.
            </p>
          </div>
        </div>

        {/* Form Column */}
        <div className="lg:col-span-7 p-7 sm:p-10 lg:p-12">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-full border border-[#E8DFD3] bg-[#FAF8F5] p-1">
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`rounded-full px-5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-[#4A382B] text-[#FAF8F5]'
                    : 'text-[#786A5E] hover:text-[#2C221B]'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => switchMode('register')}
                className={`rounded-full px-5 py-1.5 text-[12.5px] font-medium transition-colors ${
                  mode === 'register'
                    ? 'bg-[#4A382B] text-[#FAF8F5]'
                    : 'text-[#786A5E] hover:text-[#2C221B]'
                }`}
              >
                Create Account
              </button>
            </div>

            <StatusBadge tone={backendStatus === 'connected' ? 'sage' : 'amber'} dot>
              {backendStatus === 'connected' ? 'Auth API Live' : 'Stage 2 Backend Offline'}
            </StatusBadge>
          </div>

          <h1 className="mt-7 font-editorial text-4xl font-medium text-[#2C221B]">
            {mode === 'login' ? 'Welcome back' : 'Create your account'}
          </h1>
          <p className="mt-1.5 text-[13.5px] text-[#786A5E]">
            {mode === 'login'
              ? 'Sign in to access your tracked perfumes, saved store URLs, and price alerts.'
              : 'Register to save your three shopping websites and receive price-drop notifications.'}
          </p>

          {backendStatus !== 'connected' && (
            <div className="mt-5 rounded-xl border border-[#E7D8BC] bg-[#F8F2E6] px-4 py-3 text-[12.5px] leading-relaxed text-[#6E5220]">
              Client-side validation is active. Actual user registration and login execute once
              the Python FastAPI backend starts in Stage 2.
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            {mode === 'register' && (
              <div>
                <label htmlFor="auth-name" className="block text-[12px] font-medium text-[#4A382B] mb-1">
                  Full Name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Amina Laurent"
                  autoComplete="name"
                  className="w-full rounded-xl border border-[#D6C7B5] bg-[#FAF8F5] px-3.5 py-2.5 text-[13.5px] text-[#2C221B] placeholder:text-[#A59687] focus:border-[#8C6F56] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            <div>
              <label htmlFor="auth-email" className="block text-[12px] font-medium text-[#4A382B] mb-1">
                Email Address
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                autoComplete="email"
                className="w-full rounded-xl border border-[#D6C7B5] bg-[#FAF8F5] px-3.5 py-2.5 text-[13.5px] text-[#2C221B] placeholder:text-[#A59687] focus:border-[#8C6F56] focus:bg-white focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="auth-password" className="block text-[12px] font-medium text-[#4A382B] mb-1">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  className="w-full rounded-xl border border-[#D6C7B5] bg-[#FAF8F5] pl-3.5 pr-10 py-2.5 text-[13.5px] text-[#2C221B] placeholder:text-[#A59687] focus:border-[#8C6F56] focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#9A8774] hover:text-[#2C221B]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>

              {mode === 'register' && password.length > 0 && (
                <div className="mt-2">
                  <div className="grid grid-cols-4 gap-1.5">
                    {[1, 2, 3, 4].map((step) => (
                      <div
                        key={step}
                        className={`h-1 rounded-full transition-colors ${
                          strength.score >= step ? 'bg-[#8C6F56]' : 'bg-[#E8DFD3]'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-[11.5px] text-[#786A5E]">
                    Strength: <span className="font-medium text-[#4A382B]">{strength.label}</span>
                  </p>
                </div>
              )}
            </div>

            {mode === 'register' && (
              <div>
                <label htmlFor="auth-confirm" className="block text-[12px] font-medium text-[#4A382B] mb-1">
                  Confirm Password
                </label>
                <input
                  id="auth-confirm"
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter your password"
                  autoComplete="new-password"
                  className="w-full rounded-xl border border-[#D6C7B5] bg-[#FAF8F5] px-3.5 py-2.5 text-[13.5px] text-[#2C221B] placeholder:text-[#A59687] focus:border-[#8C6F56] focus:bg-white focus:outline-none"
                />
              </div>
            )}

            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-[#E7CDC9] bg-[#F8ECEA] px-3.5 py-3 text-[12.5px] text-[#834238]">
                <AlertCircle className="h-4 w-4 mt-0.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#4A382B] px-6 py-3 text-[13.5px] font-medium text-[#FAF8F5] hover:bg-[#2C221B] disabled:opacity-60 transition-colors"
            >
              {submitting
                ? mode === 'login'
                  ? 'Signing in...'
                  : 'Creating account...'
                : mode === 'login'
                  ? 'Sign In'
                  : 'Create Account'}
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <p className="mt-6 text-center text-[12.5px] text-[#786A5E]">
            Want to inspect the backend setup first?{' '}
            <Link to="/integrations" className="font-medium text-[#8C6F56] hover:text-[#2C221B]">
              View API integrations
            </Link>
          </p>
        </div>
      </div>
    </div>
  )
}
