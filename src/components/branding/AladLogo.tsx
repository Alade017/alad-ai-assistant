import { useId } from 'react'

interface AladLogoProps {
  variant?: 'symbol' | 'wordmark' | 'full'
  size?: number
  tone?: 'color' | 'light'
  className?: string
}

export function AladSymbol({ size = 40, className = '', decorative = false }: { size?: number; className?: string; decorative?: boolean }) {
  const gradientId = `alad-gradient-${useId().replace(/:/g, '')}`
  return (
    <svg width={size} height={size} viewBox="0 0 160 160" fill="none" className={className} role={decorative ? undefined : "img"} aria-label={decorative ? undefined : "ALAD symbol"} aria-hidden={decorative || undefined}>
      <defs>
        <linearGradient id={gradientId} x1="32" y1="142" x2="126" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#1677FF" />
          <stop offset="0.56" stopColor="#4D63F4" />
          <stop offset="1" stopColor="#A55AE8" />
        </linearGradient>
      </defs>
      <path d="M80 18C74 18 69.8 20.9 67.2 26L28 112.5C23.2 123 29.8 135 41.1 137.4L84.2 148L73.7 124.8L54.2 119.5L80 70L105.8 119.5L86.3 124.8L75.8 148L118.9 137.4C130.2 135 136.8 123 132 112.5L92.8 26C90.2 20.9 86 18 80 18Z" fill={`url(#${gradientId})`} />
      <path d="M80 84.5C82.1 94.4 87.6 99.9 97.5 102C87.6 104.1 82.1 109.6 80 119.5C77.9 109.6 72.4 104.1 62.5 102C72.4 99.9 77.9 94.4 80 84.5Z" fill="#BCE6FF" />
      <circle cx="80" cy="102" r="4.2" fill="#6D9CF7" />
    </svg>
  )
}

export function AladLogo({ variant = 'full', size = 40, tone = 'color', className = '' }: AladLogoProps) {
  const wordColor = tone === 'light' ? '#FFFFFF' : '#111827'

  if (variant === 'symbol') return <AladSymbol size={size} className={className} />

  return (
    <span className={`inline-flex items-center ${className}`} role="img" aria-label="ALAD — Your Personal Intelligence">
      <AladSymbol size={size} decorative />
      {variant === 'wordmark' ? (
        <span className="ml-2 text-[20px] font-semibold tracking-[0.28em]" style={{ color: wordColor }}>ALAD</span>
      ) : (
        <span className="ml-2 flex flex-col leading-none">
          <span className="text-[20px] font-semibold tracking-[0.28em]" style={{ color: wordColor }}>ALAD</span>
          <span className="mt-1 text-[8px] font-bold tracking-[0.16em]" style={{ color: tone === 'light' ? '#BFDBFE' : '#5B5BEF' }}>YOUR PERSONAL INTELLIGENCE</span>
        </span>
      )}
    </span>
  )
}
