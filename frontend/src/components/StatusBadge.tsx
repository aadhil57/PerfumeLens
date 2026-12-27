import type { ReactNode } from 'react'

type BadgeTone = 'neutral' | 'sage' | 'amber' | 'terracotta' | 'outline'

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral: 'bg-[#F2ECE4] text-[#4A382B] border-[#E8DFD3]',
  sage: 'bg-[#EEF3EF] text-[#3F5945] border-[#D3E0D5]',
  amber: 'bg-[#F8F2E6] text-[#7D5E29] border-[#E7D8BC]',
  terracotta: 'bg-[#F8ECEA] text-[#834238] border-[#E7CDC9]',
  outline: 'bg-white text-[#786A5E] border-[#E8DFD3]',
}

export function StatusBadge({
  tone = 'neutral',
  dot = false,
  className = '',
  children,
}: {
  tone?: BadgeTone
  dot?: boolean
  className?: string
  children: ReactNode
}) {
  const dotColor =
    tone === 'sage'
      ? 'bg-[#4E6B55]'
      : tone === 'amber'
        ? 'bg-[#9E7B42]'
        : tone === 'terracotta'
          ? 'bg-[#944F44]'
          : 'bg-[#8C6F56]'

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium tracking-wide whitespace-nowrap ${TONE_CLASSES[tone]} ${className}`}
    >
      {dot && <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />}
      {children}
    </span>
  )
}
