import { useState } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2 } from 'lucide-react'
import type { CalendarEvent } from '../types/domain'

const seed: CalendarEvent[] = [
  { id: '1', title: 'Team stand-up', date: '2026-12-29', time: '10:00', duration: '30 min', color: 'blue' },
  { id: '2', title: 'Product review', date: '2026-12-29', time: '14:00', duration: '1 hr', color: 'violet' },
  { id: '3', title: 'Maya 1:1', date: '2026-12-30', time: '11:30', duration: '45 min', color: 'emerald' },
]

export function Calendar() {
  const [events, setEvents] = useState(seed)
  const [view, setView] = useState<'Month' | 'Week' | 'Day'>('Month')
  const days = Array.from({ length: 35 }, (_, index) => index - 3)
  const add = () => setEvents((current) => [...current, { id: crypto.randomUUID(), title: 'New event', date: '2026-12-29', time: '16:00', duration: '30 min', color: 'amber' }])

  const colors = { blue: 'border-blue-200 bg-blue-50 text-blue-700', violet: 'border-violet-200 bg-violet-50 text-violet-700', amber: 'border-amber-200 bg-amber-50 text-amber-700', emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700' }

  return (
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4"><div><p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Your schedule</p><div className="flex items-center gap-2"><button type="button" className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><ChevronLeft size={16} /></button><h2 className="text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">December 2026</h2><button type="button" className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><ChevronRight size={16} /></button></div></div><div className="flex items-center gap-2"><div className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">{(['Month','Week','Day'] as const).map((item) => <button key={item} type="button" onClick={() => setView(item)} className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 ${view === item ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>{item}</button>)}</div><button type="button" onClick={add} className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><Plus size={15} /> Event</button></div></header>
      {view === 'Month' ? <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"><div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">{['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map((day) => <div key={day} className="py-2.5">{day}</div>)}</div><div className="grid grid-cols-7">{days.map((day, index) => { const date = day > 0 && day <= 31 ? day : null; const dayEvents = date ? events.filter((event) => event.date.endsWith(String(date).padStart(2,'0'))) : []; return <div key={index} className="min-h-24 border-b border-r border-slate-100 p-1.5 transition-colors hover:bg-slate-50/70 last:border-r-0 sm:min-h-32 sm:p-2"><span className={`grid h-6 w-6 place-items-center rounded-full text-xs ${date === 29 ? 'bg-blue-600 font-bold text-white' : 'text-slate-500'}`}>{date}</span><div className="mt-1 space-y-1">{dayEvents.slice(0,2).map((event) => <div key={event.id} className={`truncate rounded border px-1.5 py-1 text-[10px] font-semibold ${colors[event.color]}`}>{event.time} {event.title}</div>)}</div></div> })}</div></div> : <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"><p className="text-sm font-semibold text-slate-700">{view} view</p><div className="mt-4 space-y-2">{events.map((event) => <article key={event.id} className={`flex items-center rounded-xl border px-4 py-3 transition-shadow hover:shadow-sm ${colors[event.color]}`}><div className="flex-1"><h3 className="text-sm font-semibold">{event.title}</h3><p className="mt-1 text-xs opacity-70">{event.time} · {event.duration}</p></div><button type="button" onClick={() => setEvents((current) => current.filter((item) => item.id !== event.id))} className="grid h-9 w-9 place-items-center rounded-xl transition hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current" aria-label="Delete event"><Trash2 size={14} /></button></article>)}</div></div>}
    </div>
  )
}
