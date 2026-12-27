export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5 select-none">
      <svg
        width={compact ? 24 : 28}
        height={compact ? 24 : 28}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        {/* Minimalist bottle silhouette + subtle lens ring */}
        <rect x="11.5" y="4" width="9" height="4.5" rx="1.2" fill="#8C6F56" />
        <rect x="14" y="8.5" width="4" height="3" fill="#B59B82" />
        <rect
          x="7.5"
          y="11.5"
          width="17"
          height="16.5"
          rx="3.5"
          fill="#FFFFFF"
          stroke="#4A382B"
          strokeWidth="1.4"
        />
        <circle cx="16" cy="20" r="4.2" stroke="#8C6F56" strokeWidth="1.3" />
        <circle cx="16" cy="20" r="1.4" fill="#8C6F56" />
      </svg>
      <span className="font-editorial text-[22px] font-semibold tracking-tight text-[#2C221B] leading-none">
        Perfume<span className="text-[#8C6F56] font-normal italic">Lens</span>
      </span>
    </span>
  )
}
