import { useState } from 'react'
import { Bell, Plus, Trash2 } from 'lucide-react'
import type { Reminder } from '../types/domain'

const seed: Reminder[] = [
  { id: '1', title: 'Team stand-up', date: 'Today', time: '10:00 AM', repeat: 'Weekly', completed: false },
  { id: '2', title: 'Call with Maya', date: 'Today', time: '1:30 PM', repeat: 'None', completed: false },
  { id: '3', title: 'Submit expense report', date: 'Yesterday', time: '4:45 PM', repeat: 'Monthly', completed: true },
]

export function Reminders() {
  const [items, setItems] = useState(seed)
  const [title, setTitle] = useState('')

  const add = () => {
    if (!title.trim()) return
    setItems((current) => [{ id: crypto.randomUUID(), title: title.trim(), date: 'Today', time: '5:00 PM', repeat: 'None', completed: false }, ...current])
    setTitle('')
  }

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      <div className="mb-6"><h2 className="text-xl font-bold text-slate-950">Reminders</h2><p className="mt-1 text-sm text-slate-500">Frontend-only simulated notifications.</p></div>
      <div className="mb-5 flex gap-2"><input aria-label="New reminder title" value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && add()} placeholder="New reminder" className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-blue-300" /><button type="button" onClick={add} className="grid h-11 w-11 place-items-center rounded-xl bg-blue-600 text-white"><Plus size={18} /></button></div>
      <div className="grid gap-3 md:grid-cols-2">
        {items.map((item) => (
          <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start gap-3"><span className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600"><Bell size={17} /></span><div className="min-w-0 flex-1"><h3 className={`text-sm font-semibold ${item.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{item.title}</h3><p className="mt-1 text-xs text-slate-400">{item.date} · {item.time} · {item.repeat}</p></div><button type="button" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label={`Delete ${item.title}`}><Trash2 size={15} /></button></div>
            <button type="button" onClick={() => setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, completed: !entry.completed } : entry))} className={`mt-4 h-8 rounded-lg px-3 text-xs font-semibold ${item.completed ? 'bg-slate-100 text-slate-500' : 'bg-blue-50 text-blue-700'}`}>{item.completed ? 'Marked complete' : 'Mark complete'}</button>
          </article>
        ))}
      </div>
    </div>
  )
}
