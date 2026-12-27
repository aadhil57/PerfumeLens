export const MAX_IMAGE_BYTES = 10 * 1024 * 1024 // 10 MB
export const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']

export interface UrlValidationResult {
  valid: boolean
  normalizedUrl: string
  domain: string
  error?: string
}

export function validateStoreUrl(rawUrl: string): UrlValidationResult {
  const trimmed = rawUrl.trim()
  if (!trimmed) {
    return {
      valid: false,
      normalizedUrl: '',
      domain: '',
      error: 'Enter a shopping website URL (e.g. https://store.example.com).',
    }
  }

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`

  try {
    const parsed = new URL(withProtocol)
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return {
        valid: false,
        normalizedUrl: '',
        domain: '',
        error: 'Only HTTP or HTTPS URLs are supported.',
      }
    }

    const hostname = parsed.hostname.toLowerCase().replace(/^www\./, '')
    if (!hostname.includes('.') || hostname.startsWith('.') || hostname.endsWith('.')) {
      return {
        valid: false,
        normalizedUrl: '',
        domain: '',
        error: 'Enter a valid domain name (e.g. retailer.com).',
      }
    }

    return {
      valid: true,
      normalizedUrl: parsed.toString().replace(/\/$/, ''),
      domain: hostname,
    }
  } catch {
    return {
      valid: false,
      normalizedUrl: '',
      domain: '',
      error: 'URL format is invalid. Check for spaces or unsupported characters.',
    }
  }
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported format. Please upload a JPG, PNG, or WebP bottle image.'
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return 'Image exceeds the 10 MB limit. Choose a smaller or compressed photo.'
  }
  return null
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function formatCurrency(value: number | null, currency = 'USD'): string {
  if (value === null || Number.isNaN(value)) return '—'
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      maximumFractionDigits: 2,
    }).format(value)
  } catch {
    return `${currency} ${value.toFixed(2)}`
  }
}

export function formatRelativeDate(iso: string | null): string {
  if (!iso) return 'Not checked yet'
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return 'Unknown'
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  }).format(date)
}

export function validateEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())
}

export interface PasswordStrength {
  score: 0 | 1 | 2 | 3 | 4
  label: 'Too short' | 'Weak' | 'Fair' | 'Strong' | 'Very strong'
}

export function getPasswordStrength(password: string): PasswordStrength {
  if (password.length < 8) return { score: 0, label: 'Too short' }
  let score = 1
  if (/[A-Z]/.test(password) && /[a-z]/.test(password)) score += 1
  if (/\d/.test(password)) score += 1
  if (/[^A-Za-z0-9]/.test(password) || password.length >= 12) score += 1
  const labels: PasswordStrength['label'][] = ['Too short', 'Weak', 'Fair', 'Strong', 'Very strong']
  return { score: Math.min(score, 4) as PasswordStrength['score'], label: labels[Math.min(score, 4)] }
}

export function deriveLabelFromDomain(domain: string): string {
  const base = domain.split('.')[0] ?? domain
  if (!base) return 'Shopping Website'
  return base.charAt(0).toUpperCase() + base.slice(1)
}
