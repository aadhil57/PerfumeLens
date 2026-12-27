import type {
  AlertRule,
  AppNotification,
  AuthResponse,
  IdentificationResponse,
  PerfumeProduct,
  PriceSnapshot,
  StoreSlot,
  UserProfile,
} from '../types/perfume'

export const API_BASE_URL: string =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, '') || 'http://localhost:8000/api/v1'

export const AUTH_TOKEN_KEY = 'perfumelens.auth.token'

export class ApiError extends Error {
  status: number
  isNetworkError: boolean

  constructor(message: string, status = 0, isNetworkError = false) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.isNetworkError = isNetworkError
  }
}

async function request<T>(
  path: string,
  options: RequestInit = {},
  timeoutMs = 5000,
): Promise<T> {
  const controller = new AbortController()
  const timer = window.setTimeout(() => controller.abort(), timeoutMs)
  const token = window.localStorage.getItem(AUTH_TOKEN_KEY)

  const headers = new Headers(options.headers)
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (token && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${token}`)
  }

  try {
    const response = await fetch(`${API_BASE_URL}${path}`, {
      ...options,
      headers,
      signal: controller.signal,
    })

    if (!response.ok) {
      let detail = `Request failed with status ${response.status}`
      try {
        const body = (await response.json()) as { detail?: string; message?: string }
        detail = body.detail || body.message || detail
      } catch {
        // Fallback to HTTP status message
      }
      throw new ApiError(detail, response.status, false)
    }

    if (response.status === 204) {
      return undefined as T
    }

    return (await response.json()) as T
  } catch (error) {
    if (error instanceof ApiError) throw error
    if (error instanceof DOMException && error.name === 'AbortError') {
      throw new ApiError(
        `Backend did not respond at ${API_BASE_URL}. Stage 2 FastAPI server is not running yet.`,
        0,
        true,
      )
    }
    throw new ApiError(
      `Unable to reach backend at ${API_BASE_URL}. Start the Stage 2 FastAPI server to enable live sync.`,
      0,
      true,
    )
  } finally {
    window.clearTimeout(timer)
  }
}

export const apiClient = {
  async checkHealth(): Promise<{ status: string; version?: string; database?: string }> {
    return request('/health', { method: 'GET' }, 3000)
  },

  async register(payload: {
    fullName: string
    email: string
    password: string
  }): Promise<AuthResponse> {
    return request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async login(payload: { email: string; password: string }): Promise<AuthResponse> {
    return request('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async getMe(): Promise<UserProfile> {
    return request('/auth/me', { method: 'GET' })
  },

  async getStores(): Promise<StoreSlot[]> {
    return request('/stores', { method: 'GET' })
  },

  async saveStores(slots: StoreSlot[]): Promise<StoreSlot[]> {
    return request('/stores', {
      method: 'PUT',
      body: JSON.stringify({ stores: slots }),
    })
  },

  async getPerfumes(params?: {
    q?: string
    brand?: string
    variant?: string
    sizeMl?: string
    sort?: string
  }): Promise<PerfumeProduct[]> {
    const query = new URLSearchParams()
    if (params?.q) query.set('q', params.q)
    if (params?.brand) query.set('brand', params.brand)
    if (params?.variant) query.set('variant', params.variant)
    if (params?.sizeMl) query.set('size_ml', params.sizeMl)
    if (params?.sort) query.set('sort', params.sort)
    const suffix = query.toString() ? `?${query.toString()}` : ''
    return request(`/perfumes${suffix}`, { method: 'GET' })
  },

  async getPriceHistory(perfumeId: string, range: string): Promise<PriceSnapshot[]> {
    return request(`/perfumes/${encodeURIComponent(perfumeId)}/history?range=${range}`, {
      method: 'GET',
    })
  },

  async identifyPerfume(
    imageFile: File,
    hints: { brand?: string; sizeMl?: string },
  ): Promise<IdentificationResponse> {
    const formData = new FormData()
    formData.append('image', imageFile)
    if (hints.brand) formData.append('brand_hint', hints.brand)
    if (hints.sizeMl) formData.append('size_hint_ml', hints.sizeMl)

    return request(
      '/identify',
      {
        method: 'POST',
        body: formData,
      },
      35000,
    )
  },

  async getAlerts(): Promise<AlertRule[]> {
    return request('/alerts', { method: 'GET' })
  },

  async createAlert(
    payload: Omit<AlertRule, 'id' | 'createdAt' | 'syncSource'>,
  ): Promise<AlertRule> {
    return request('/alerts', {
      method: 'POST',
      body: JSON.stringify(payload),
    })
  },

  async deleteAlert(alertId: string): Promise<void> {
    return request(`/alerts/${encodeURIComponent(alertId)}`, { method: 'DELETE' })
  },

  async getNotifications(): Promise<AppNotification[]> {
    return request('/notifications', { method: 'GET' })
  },

  async markNotificationRead(notificationId: string): Promise<void> {
    return request(`/notifications/${encodeURIComponent(notificationId)}/read`, {
      method: 'POST',
    })
  },
}
