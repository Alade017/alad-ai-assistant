import { useId, type ReactNode } from 'react'

interface PageHeaderProps {
  eyebrow: string
  title: string
  description?: string
  actions?: ReactNode
}

export function PageHeader({ eyebrow, title, description, actions }: PageHeaderProps) {
  const titleId = useId()

  return (
    <header aria-labelledby={titleId} className="alad-page-header mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="alad-page-header-copy min-w-0">
        <p className="alad-page-header-eyebrow text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">{eyebrow}</p>
        <h2 id={titleId} className="alad-page-header-title mt-1 text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">{title}</h2>
        {description && <p className="alad-page-header-description mt-1 max-w-2xl text-sm leading-6 text-slate-500">{description}</p>}
      </div>
      {actions && <div className="alad-page-header-actions flex flex-wrap items-center gap-2">{actions}</div>}
    </header>
  )
}