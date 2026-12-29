import { motion } from 'framer-motion'
import { ArrowRight, Sparkles } from 'lucide-react'
import { useLocation } from 'react-router-dom'

export function PlaceholderPage() {
  const location = useLocation()
  const title = location.pathname === '/' ? 'Dashboard' : location.pathname.slice(1).replace(/(^|-)(.)/g, (_, __, letter: string) => letter.toUpperCase())

  return (
    <div className="grid min-h-[calc(100vh-64px)] place-items-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-md text-center"
      >
        <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600">
          <Sparkles size={22} />
        </span>
        <h2 className="mt-5 text-2xl font-bold tracking-tight text-slate-950">{title}</h2>
        <p className="mt-2 text-sm leading-6 text-slate-500">
          This workspace is being prepared as part of the next implementation phase.
        </p>
        {location.pathname !== '/' && (
          <button type="button" className="mx-auto mt-5 flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white hover:bg-blue-700">
            Open local preview <ArrowRight size={16} />
          </button>
        )}
      </motion.div>
    </div>
  )
}
