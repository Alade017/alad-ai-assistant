import { useMemo, useState } from 'react'
import { Plus, Search, Trash2 } from 'lucide-react'
import type { Memory } from '../types/domain'

export function Memory() {
  const [items, setItems] = useState<Memory[]>([
    { id: '1', title: 'Communication preference', content: 'Prefer concise, structured responses with clear next steps.', category: 'Personal preferences', source: 'User', createdAt: '2026-12-29', updatedAt: '2026-12-29' },
    { id: '2', title: 'Role', content: 'Product designer working across strategy and implementation.', category: 'Professional information', source: 'User', createdAt: '2026-12-29', updatedAt: '2026-12-29' },
    { id: '3', title: 'Current project', content: 'Building a premium personal AI assistant frontend.', category: 'Projects', source: 'User', createdAt: '2026-12-29', updatedAt: '2026-12-29' },
  ])
  const [search, setSearch] = useState('')
  const visible = useMemo(() => items.filter((item) => `${item.title} ${item.content} ${item.category}`.toLowerCase().includes(search.toLowerCase())), [items, search])

  const add = () => setItems((current) => [{ id: crypto.randomUUID(), title: 'New memory', content: 'Edit this saved memory.', category: 'Personal preferences', source: 'User', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }, ...current])

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-950">Memory</h2><p className="mt-1 text-sm text-slate-500">Saved preferences and personal context. Stored locally.</p></div><button type="button" onClick={add} className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"><Plus size={16} /> Add memory</button></div>
      <div className="mb-4 flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3"><Search size={15} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search memory" className="min-w-0 flex-1 bg-transparent text-sm outline-none" /></div>
      <div className="grid gap-3 md:grid-cols-2">
        {visible.map((item) => (
          <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-3"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500">{item.category}</span><button type="button" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label="Delete memory"><Trash2 size={15} /></button></div>
            <input value={item.title} onChange={(event) => setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, title: event.target.value } : entry))} className="mt-3 w-full text-sm font-bold text-slate-800 outline-none" />
            <textarea value={item.content} onChange={(event) => setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, content: event.target.value } : entry))} rows={3} className="mt-2 w-full resize-none text-sm leading-6 text-slate-500 outline-none" />
          </article>
        ))}
      </div>
    </div>
  )
}
