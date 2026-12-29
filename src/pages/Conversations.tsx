import { useMemo, useState } from 'react'
import { MessageSquareText, Plus, Search, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

interface ConversationItem { id: string; title: string; preview: string; updatedAt: string }

export function Conversations() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [items, setItems] = useState<ConversationItem[]>([
    { id: '1', title: 'Quarterly planning', preview: 'Action plan and milestone priorities', updatedAt: '18 min ago' },
    { id: '2', title: 'React architecture review', preview: 'Component structure recommendations', updatedAt: '2 hr ago' },
    { id: '3', title: 'Travel itinerary', preview: 'Booking checklist for Lisbon', updatedAt: 'Yesterday' },
  ])

  const visible = useMemo(() => items.filter((item) => `${item.title} ${item.preview}`.toLowerCase().includes(search.toLowerCase())), [items, search])
  const create = () => { navigate('/assistant') }

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-950">Conversations</h2><p className="mt-1 text-sm text-slate-500">Manage your recent assistant conversations.</p></div><button type="button" onClick={create} className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"><Plus size={16} /> New conversation</button></div>
      <div className="mb-4 flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3"><Search size={15} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" className="min-w-0 flex-1 bg-transparent text-sm outline-none" /></div>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {visible.length === 0 ? <div className="p-10 text-center text-sm text-slate-500">No conversations found.</div> : visible.map((item) => (
          <div key={item.id} className="group flex items-center gap-3 border-b border-slate-100 px-4 py-4 last:border-0">
            <button type="button" onClick={() => navigate('/assistant')} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600"><MessageSquareText size={17} /></button>
            <button type="button" onClick={() => navigate('/assistant')} className="min-w-0 flex-1 text-left"><p className="truncate text-sm font-semibold text-slate-800">{item.title}</p><p className="mt-1 truncate text-xs text-slate-400">{item.preview}</p></button>
            <span className="hidden text-xs text-slate-400 sm:block">{item.updatedAt}</span>
            <button type="button" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label="Delete conversation"><Trash2 size={15} /></button>
          </div>
        ))}
      </section>
    </div>
  )
}
