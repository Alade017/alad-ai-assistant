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
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div><p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Stay on track</p><h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">Reminders</h2><p className="mt-1.5 text-sm text-slate-500">Keep important moments in view.</p></div>
      <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50"><input aria-label="New reminder title" value={title} onChange={(event) => setTitle(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && add()} placeholder="New reminder" className="h-11 min-w-0 flex-1 rounded-xl bg-transparent px-3 text-sm outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-100" /><button type="button" onClick={add} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label="Add reminder"><Plus size={18} /></button></div>
      {items.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((item) => (
          <article key={item.id} className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-within:border-blue-200 focus-within:shadow-md">
            <div className="flex items-start gap-3"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100"><Bell size={17} /></span><div className="min-w-0 flex-1"><h3 className={`text-sm font-semibold ${item.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{item.title}</h3><p className="mt-1 text-xs text-slate-400">{item.date} · {item.time} · {item.repeat}</p></div><button type="button" onClick={() => setItems((current) => current.filter((entry) => entry.id !== item.id))} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100" aria-label={`Delete ${item.title}`}><Trash2 size={15} /></button></div>
            <button type="button" onClick={() => setItems((current) => current.map((entry) => entry.id === item.id ? { ...entry, completed: !entry.completed } : entry))} aria-pressed={item.completed} className={`mt-5 h-9 rounded-xl px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${item.completed ? 'bg-slate-100 text-slate-500' : 'bg-blue-50 text-blue-700'}`}>{item.completed ? 'Marked complete' : 'Mark complete'}</button>
          </article>
          ))}
        </div>
      ) : (
        <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center" aria-labelledby="reminders-empty-title">
          <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100"><Bell size={20} /></span>
          <h3 id="reminders-empty-title" className="text-base font-semibold text-slate-900">You're all caught up</h3>
          <p className="mt-1.5 max-w-sm text-sm leading-6 text-slate-500">There are no reminders to show. Add a reminder above to keep your next important moment in view.</p>
        </section>
      )}
    </div>
  )
}
