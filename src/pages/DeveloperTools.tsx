import { useState } from 'react'
import { Code2, FileText, RefreshCw, Sparkles } from 'lucide-react'

const features = [
  { label: 'Code explanation', icon: Code2 },
  { label: 'Code review', icon: RefreshCw },
  { label: 'Debugging', icon: Sparkles },
  { label: 'Code generation', icon: FileText },
  { label: 'Documentation assistance', icon: FileText },
  { label: 'Programming language selection', icon: Code2 },
]

export function DeveloperTools() {
  const [selected, setSelected] = useState(features[0].label)
  return (
    <div data-technical="true" className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-7"><p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">Build with ALAD</p><h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Developer Tools</h2><p className="mt-1 text-sm text-slate-500">Explore coding workflows and assistance modes.</p></header>
      <section aria-label="Developer assistance modes" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {features.map((feature) => {
          const Icon = feature.icon
          return <button key={feature.label} type="button" onClick={() => setSelected(feature.label)} className={`group flex min-h-32 flex-col items-start gap-3 rounded-2xl border bg-white p-5 text-left shadow-sm shadow-slate-100/70 transition hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${selected === feature.label ? 'border-blue-300 bg-blue-50/40 ring-2 ring-blue-100' : 'border-slate-200'}`} aria-pressed={selected === feature.label}><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-100"><Icon size={19} /></span><span className="text-sm font-semibold text-slate-800">{feature.label}</span><span className="text-xs leading-5 text-slate-500">Select this workflow to explore the available experience.</span></button>
        })}
      </section>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm shadow-slate-100/70 sm:p-8">
        <div className="mx-auto max-w-xl text-center"><span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-violet-50 text-violet-600"><Sparkles size={19} /></span><h3 className="mt-3 text-sm font-semibold text-slate-900">{selected}</h3><p className="mt-2 text-sm leading-6 text-slate-500">This is a UI demonstration. Live code analysis and execution are not available in this prototype yet.</p></div>
      </div>
    </div>
  )
}
