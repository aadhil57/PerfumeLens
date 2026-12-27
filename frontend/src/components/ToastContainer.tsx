import { CheckCircle2, Info, AlertTriangle, X } from 'lucide-react'
import { useApp } from '../contexts/AppContext'

export function ToastContainer() {
  const { toasts, dismissToast } = useApp()
  if (toasts.length === 0) return null

  return (
    <div
      className="fixed bottom-5 right-5 z-50 flex flex-col gap-2.5 max-w-sm w-[calc(100vw-2.5rem)]"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const Icon =
          toast.tone === 'success'
            ? CheckCircle2
            : toast.tone === 'warning'
              ? AlertTriangle
              : Info

        const accent =
          toast.tone === 'success'
            ? 'text-[#4E6B55]'
            : toast.tone === 'warning'
              ? 'text-[#8E6D35]'
              : 'text-[#8C6F56]'

        return (
          <div
            key={toast.id}
            className="flex items-start gap-3 rounded-xl border border-[#D6C7B5] bg-white/95 backdrop-blur-md px-4 py-3 text-sm text-[#2C221B] shadow-editorial"
          >
            <Icon className={`h-4 w-4 mt-0.5 shrink-0 ${accent}`} />
            <p className="flex-1 leading-snug text-[13px]">{toast.message}</p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              aria-label="Dismiss notification"
              className="text-[#9A8774] hover:text-[#2C221B] transition-colors"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )
      })}
    </div>
  )
}
