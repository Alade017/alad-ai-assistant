import { motion } from 'framer-motion'
import { Sparkles } from 'lucide-react'
import { useLocation } from 'react-router-dom'

export function PlaceholderPage() {
  const location = useLocation()
  const title = location.pathname === '/' ? 'Dashboard' : location.pathname.slice(1).replace(/(^|-)(.)/g, (_, __, letter: string) => letter.toUpperCase())

  return (
    <div className="grid min-h-[calc(100vh-64px)] place-items-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-lg rounded-3xl border border-slate-200/80 bg-white px-6 py-10 text-center shadow-sm shadow-slate-200/50 sm:px-10 sm:py-12"
      >
        <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl border border-blue-100 bg-gradient-to-br from-blue-50 to-violet-50 text-blue-600 shadow-sm shadow-blue-100/60">
          <Sparkles size={22} />
        </span>
        <span className="mt-5 inline-flex items-center rounded-full border border-blue-100 bg-blue-50/70 px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.12em] text-blue-700">Coming in a future update</span>
        <h2 className="mt-3 text-2xl font-bold tracking-tight text-slate-950">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          This area is not available in the current prototype yet. Its workspace experience will appear here in a future update.
        </p>
      </motion.div>
    </div>
  )
}
