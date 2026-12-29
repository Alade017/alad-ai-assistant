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
    <div data-technical="true" className="mx-auto max-w-4xl p-4 sm:p-6 lg:p-8">
      <h2 className="mb-6 text-xl font-bold text-slate-950">Developer Tools</h2>
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {features.map((feature) => {
          const Icon = feature.icon
          return <button key={feature.label} type="button" onClick={() => setSelected(feature.label)} className={`flex flex-col items-center gap-2 rounded-xl border border-slate-200 bg-white p-5 text-center hover:border-blue-200 ${selected === feature.label ? 'ring-2 ring-blue-200' : ''}`}><Icon size={20} className="text-blue-600" /><span className="text-xs font-semibold text-slate-700">{feature.label}</span></button>
        })}
      </div>
      <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">
        <p>Mock AI demonstration. This section will connect to real code tools and AI APIs in a future backend phase.</p>
      </div>
    </div>
  )
}
