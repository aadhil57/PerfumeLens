import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { API_BASE_URL, AUTH_TOKEN_KEY, apiClient } from '../lib/api'
import type {
  AlertRule,
  AppNotification,
  PerfumeProduct,
  StoreSlot,
  UserProfile,
} from '../types/perfume'

export type BackendStatus = 'checking' | 'connected' | 'offline'

export interface ToastItem {
  id: string
  message: string
  tone: 'info' | 'success' | 'warning'
}

const STORAGE_STORES_KEY = 'perfumelens.draft.stores.v1'
const STORAGE_ALERTS_KEY = 'perfumelens.draft.alerts.v1'
const STORAGE_NOTIFS_KEY = 'perfumelens.draft.notifications.v1'

export const EMPTY_STORE_SLOTS: StoreSlot[] = [
  {
    slot: 1,
    label: 'Website 1',
    url: '',
    domain: '',
    authorizationStatus: 'unconfigured',
    lastCheckedAt: null,
  },
  {
    slot: 2,
    label: 'Website 2',
    url: '',
    domain: '',
    authorizationStatus: 'unconfigured',
    lastCheckedAt: null,
  },
  {
    slot: 3,
    label: 'Website 3',
    url: '',
    domain: '',
    authorizationStatus: 'unconfigured',
    lastCheckedAt: null,
  },
]

function readStoredJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

interface AppContextValue {
  apiBaseUrl: string
  backendStatus: BackendStatus
  lastHealthCheck: string | null
  checkBackendHealth: () => Promise<boolean>

  user: UserProfile | null
  setAuthSession: (token: string, profile: UserProfile) => void
  signOut: () => void

  stores: StoreSlot[]
  configuredStoreCount: number
  saveStoreSlot: (slot: 1 | 2 | 3, label: string, url: string, domain: string) => Promise<void>
  clearStoreSlot: (slot: 1 | 2 | 3) => Promise<void>

  perfumes: PerfumeProduct[]
  perfumesLoading: boolean
  refreshPerfumes: () => Promise<void>

  alerts: AlertRule[]
  addAlertRule: (rule: Omit<AlertRule, 'id' | 'createdAt' | 'syncSource'>) => Promise<void>
  removeAlertRule: (id: string) => Promise<void>
  toggleAlertRule: (id: string) => void

  notifications: AppNotification[]
  unreadCount: number
  markNotificationRead: (id: string) => Promise<void>
  markAllNotificationsRead: () => void

  toasts: ToastItem[]
  pushToast: (message: string, tone?: ToastItem['tone']) => void
  dismissToast: (id: string) => void
}

const AppContext = createContext<AppContextValue | null>(null)

export function AppProvider({ children }: { children: ReactNode }) {
  const [backendStatus, setBackendStatus] = useState<BackendStatus>('checking')
  const [lastHealthCheck, setLastHealthCheck] = useState<string | null>(null)
  const [user, setUser] = useState<UserProfile | null>(null)

  const [stores, setStores] = useState<StoreSlot[]>(() =>
    readStoredJson<StoreSlot[]>(STORAGE_STORES_KEY, EMPTY_STORE_SLOTS),
  )
  const [perfumes, setPerfumes] = useState<PerfumeProduct[]>([])
  const [perfumesLoading, setPerfumesLoading] = useState(false)

  const [alerts, setAlerts] = useState<AlertRule[]>(() =>
    readStoredJson<AlertRule[]>(STORAGE_ALERTS_KEY, []),
  )
  const [notifications, setNotifications] = useState<AppNotification[]>(() =>
    readStoredJson<AppNotification[]>(STORAGE_NOTIFS_KEY, []),
  )
  const [toasts, setToasts] = useState<ToastItem[]>([])

  const pushToast = useCallback((message: string, tone: ToastItem['tone'] = 'info') => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }])
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((item) => item.id !== id))
    }, 4200)
  }, [])

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_STORES_KEY, JSON.stringify(stores))
  }, [stores])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_ALERTS_KEY, JSON.stringify(alerts))
  }, [alerts])

  useEffect(() => {
    window.localStorage.setItem(STORAGE_NOTIFS_KEY, JSON.stringify(notifications))
  }, [notifications])

  const refreshPerfumes = useCallback(async () => {
    setPerfumesLoading(true)
    try {
      const list = await apiClient.getPerfumes()
      setPerfumes(list)
    } catch {
      // Honest empty state when backend is offline — never inject fake live prices.
      setPerfumes([])
    } finally {
      setPerfumesLoading(false)
    }
  }, [])

  const checkBackendHealth = useCallback(async (): Promise<boolean> => {
    setBackendStatus('checking')
    try {
      await apiClient.checkHealth()
      setBackendStatus('connected')
      setLastHealthCheck(new Date().toISOString())
      // Hydrate live stores, alerts, and notifications from FastAPI SQLite database
      try {
        const [remoteStores, remoteAlerts, remoteNotifs] = await Promise.all([
          apiClient.getStores(),
          apiClient.getAlerts(),
          apiClient.getNotifications(),
        ])
        if (remoteStores.length > 0) setStores(remoteStores)
        setAlerts(remoteAlerts)
        setNotifications(remoteNotifs)
      } catch {
        // Keep existing state if individual hydration call fails
      }
      // Attempt to hydrate live user data if authenticated
      if (window.localStorage.getItem(AUTH_TOKEN_KEY)) {
        try {
          const profile = await apiClient.getMe()
          setUser(profile)
        } catch {
          window.localStorage.removeItem(AUTH_TOKEN_KEY)
          setUser(null)
        }
      }
      await refreshPerfumes()
      return true
    } catch {
      setBackendStatus('offline')
      setLastHealthCheck(new Date().toISOString())
      setPerfumes([])
      return false
    }
  }, [refreshPerfumes])

  useEffect(() => {
    void checkBackendHealth()
  }, [checkBackendHealth])

  const setAuthSession = useCallback(
    (token: string, profile: UserProfile) => {
      window.localStorage.setItem(AUTH_TOKEN_KEY, token)
      setUser(profile)
      pushToast(`Signed in as ${profile.fullName}`, 'success')
    },
    [pushToast],
  )

  const signOut = useCallback(() => {
    window.localStorage.removeItem(AUTH_TOKEN_KEY)
    setUser(null)
    pushToast('Signed out of PerfumeLens.', 'info')
  }, [pushToast])

  const saveStoreSlot = useCallback(
    async (slot: 1 | 2 | 3, label: string, url: string, domain: string) => {
      const next = stores.map((item) =>
        item.slot === slot
          ? {
              ...item,
              label: label.trim() || `Website ${slot}`,
              url,
              domain,
              authorizationStatus: 'awaiting-authorization' as const,
              lastCheckedAt: null,
            }
          : item,
      )
      setStores(next)

      if (backendStatus === 'connected') {
        try {
          const persisted = await apiClient.saveStores(next)
          setStores(persisted)
          pushToast(`Saved ${domain} to backend database.`, 'success')
          return
        } catch {
          pushToast(`Saved ${domain} locally; backend sync failed.`, 'warning')
          return
        }
      }
      pushToast(`Saved ${domain} as a local draft until Stage 2 backend connects.`, 'info')
    },
    [backendStatus, pushToast, stores],
  )

  const clearStoreSlot = useCallback(
    async (slot: 1 | 2 | 3) => {
      const next = stores.map((item) =>
        item.slot === slot
          ? {
              slot,
              label: `Website ${slot}`,
              url: '',
              domain: '',
              authorizationStatus: 'unconfigured' as const,
              lastCheckedAt: null,
            }
          : item,
      )
      setStores(next)
      if (backendStatus === 'connected') {
        try {
          await apiClient.saveStores(next)
        } catch {
          // Local update remains applied
        }
      }
      pushToast(`Removed Website ${slot}.`, 'info')
    },
    [backendStatus, pushToast, stores],
  )

  const addAlertRule = useCallback(
    async (payload: Omit<AlertRule, 'id' | 'createdAt' | 'syncSource'>) => {
      const now = new Date().toISOString()
      if (backendStatus === 'connected') {
        try {
          const created = await apiClient.createAlert(payload)
          setAlerts((prev) => [created, ...prev])
          pushToast('Price-drop alert saved to your account.', 'success')
          return
        } catch {
          // Fall back to local draft with clear badge
        }
      }

      const draft: AlertRule = {
        ...payload,
        id: `draft-${Date.now()}`,
        createdAt: now,
        syncSource: 'local-draft',
      }
      setAlerts((prev) => [draft, ...prev])
      pushToast('Alert rule saved as a local draft (will sync in Stage 2).', 'info')
    },
    [backendStatus, pushToast],
  )

  const removeAlertRule = useCallback(
    async (id: string) => {
      setAlerts((prev) => prev.filter((item) => item.id !== id))
      if (backendStatus === 'connected' && !id.startsWith('draft-')) {
        try {
          await apiClient.deleteAlert(id)
        } catch {
          // Local removal persists
        }
      }
      pushToast('Alert rule removed.', 'info')
    },
    [backendStatus, pushToast],
  )

  const toggleAlertRule = useCallback((id: string) => {
    setAlerts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, active: !item.active } : item)),
    )
  }, [])

  const markNotificationRead = useCallback(
    async (id: string) => {
      setNotifications((prev) =>
        prev.map((item) => (item.id === id ? { ...item, read: true } : item)),
      )
      if (backendStatus === 'connected') {
        try {
          await apiClient.markNotificationRead(id)
        } catch {
          // Keep optimistic UI state
        }
      }
    },
    [backendStatus],
  )

  const markAllNotificationsRead = useCallback(() => {
    setNotifications((prev) => prev.map((item) => ({ ...item, read: true })))
  }, [])

  const configuredStoreCount = useMemo(
    () => stores.filter((s) => Boolean(s.url)).length,
    [stores],
  )

  const unreadCount = useMemo(
    () => notifications.filter((n) => !n.read).length,
    [notifications],
  )

  const value = useMemo<AppContextValue>(
    () => ({
      apiBaseUrl: API_BASE_URL,
      backendStatus,
      lastHealthCheck,
      checkBackendHealth,
      user,
      setAuthSession,
      signOut,
      stores,
      configuredStoreCount,
      saveStoreSlot,
      clearStoreSlot,
      perfumes,
      perfumesLoading,
      refreshPerfumes,
      alerts,
      addAlertRule,
      removeAlertRule,
      toggleAlertRule,
      notifications,
      unreadCount,
      markNotificationRead,
      markAllNotificationsRead,
      toasts,
      pushToast,
      dismissToast,
    }),
    [
      addAlertRule,
      alerts,
      backendStatus,
      checkBackendHealth,
      clearStoreSlot,
      configuredStoreCount,
      dismissToast,
      lastHealthCheck,
      markAllNotificationsRead,
      markNotificationRead,
      notifications,
      perfumes,
      perfumesLoading,
      pushToast,
      refreshPerfumes,
      removeAlertRule,
      saveStoreSlot,
      setAuthSession,
      signOut,
      stores,
      toasts,
      toggleAlertRule,
      unreadCount,
      user,
    ],
  )

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useApp must be used inside AppProvider')
  return ctx
}
