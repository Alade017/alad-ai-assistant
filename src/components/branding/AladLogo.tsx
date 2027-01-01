import originalMarkUrl from '../../assets/alad-original-mark.png'

interface AladLogoProps {
  variant?: 'symbol' | 'wordmark' | 'full'
  size?: number
  tone?: 'color' | 'light'
  className?: string
}

export function AladSymbol({ size = 40, className = '', decorative = false }: { size?: number; className?: string; decorative?: boolean }) {
  return (
    <img
      src={originalMarkUrl}
      width={size}
      height={size}
      className={className}
      alt={decorative ? '' : 'ALAD symbol'}
      aria-hidden={decorative || undefined}
      draggable={false}
    />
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
