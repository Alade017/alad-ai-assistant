import { useEffect, useState, type FormEvent } from 'react'
import { ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react'
import type { CalendarEvent } from '../types/domain'
import { services } from '../services/serviceRegistry'

type CalendarView = 'Month' | 'Week' | 'Day'

const colorClasses: Record<CalendarEvent['color'], string> = {
  blue: 'border-blue-200 bg-blue-50 text-blue-700',
  violet: 'border-violet-200 bg-violet-50 text-violet-700',
  amber: 'border-amber-200 bg-amber-50 text-amber-700',
  emerald: 'border-emerald-200 bg-emerald-50 text-emerald-700',
}

function toDateKey(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function startOfWeek(date: Date) {
  const start = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7))
  return start
}

function formatDay(date: Date) {
  return new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(date)
}

export function Calendar() {
  const [events, setEvents] = useState<CalendarEvent[]>([])
  const [anchorDate, setAnchorDate] = useState(() => new Date())
  const [view, setView] = useState<CalendarView>('Month')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [draft, setDraft] = useState({ title: '', date: toDateKey(new Date()), time: '09:00', duration: '30 min', color: 'blue' as CalendarEvent['color'] })

  useEffect(() => {
    let active = true

    services.calendar.getEvents()
      .then((result) => {
        if (!active) return
        if (result.ok) setEvents(result.data)
        else setError(result.error.message)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Calendar events could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  const monthStart = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), 1)
  const gridStart = new Date(monthStart.getFullYear(), monthStart.getMonth(), 1 - ((monthStart.getDay() + 6) % 7))
  const monthDays = Array.from({ length: 42 }, (_, index) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + index))
  const weekStart = startOfWeek(anchorDate)
  const weekDays = Array.from({ length: 7 }, (_, index) => new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate() + index))
  const visibleDays = view === 'Month' ? monthDays : view === 'Week' ? weekDays : [anchorDate]
  const heading = view === 'Month'
    ? new Intl.DateTimeFormat(undefined, { month: 'long', year: 'numeric' }).format(anchorDate)
    : view === 'Day'
      ? formatDay(anchorDate)
      : `${formatDay(weekDays[0])} – ${new Intl.DateTimeFormat(undefined, { month: 'long', day: 'numeric', year: 'numeric' }).format(weekDays[6])}`

  const movePeriod = (direction: number) => {
    setAnchorDate((current) => {
      if (view === 'Month') {
        const targetMonth = new Date(current.getFullYear(), current.getMonth() + direction, 1)
        const lastDay = new Date(targetMonth.getFullYear(), targetMonth.getMonth() + 1, 0).getDate()
        return new Date(targetMonth.getFullYear(), targetMonth.getMonth(), Math.min(current.getDate(), lastDay))
      }
      const next = new Date(current)
      next.setDate(next.getDate() + direction * (view === 'Week' ? 7 : 1))
      return next
    })
  }

  const openCreate = () => {
    setError(null)
    setDraft({ title: '', date: toDateKey(anchorDate), time: '09:00', duration: '30 min', color: 'blue' })
    setCreateOpen(true)
  }

  const createEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const title = draft.title.trim()
    if (!title) return
    setError(null)

    try {
      const result = await services.calendar.createEvent({ ...draft, title })
      if (result.ok) {
        setEvents((current) => [...current, result.data])
        setAnchorDate(new Date(`${draft.date}T12:00:00`))
        setCreateOpen(false)
      } else {
        setError(result.error.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Event could not be created.')
    }
  }

  const deleteEvent = async (id: string) => {
    setError(null)
    try {
      const result = await services.calendar.deleteEvent(id)
      if (result.ok) setEvents((current) => current.filter((event) => event.id !== id))
      else setError(result.error.message)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Event could not be deleted.')
    }
  }

  return (
    <div className="alad-secondary-page alad-calendar-page mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
      <header aria-label="Calendar navigation" className="alad-calendar-header flex flex-wrap items-end justify-between gap-4">
        <div className="alad-calendar-period min-w-0">
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Your schedule</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => movePeriod(-1)} aria-label={`Previous ${view.toLowerCase()}`} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><ChevronLeft size={16} /></button>
            <h2 className="min-w-52 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{heading}</h2>
            <button type="button" onClick={() => movePeriod(1)} aria-label={`Next ${view.toLowerCase()}`} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><ChevronRight size={16} /></button>
            <button type="button" onClick={() => setAnchorDate(new Date())} className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">Today</button>
          </div>
        </div>
        <div className="alad-calendar-controls flex items-center gap-2">
          <div role="group" aria-label="Calendar view" className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {(['Month', 'Week', 'Day'] as const).map((item) => <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)} className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 ${view === item ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>{item}</button>)}
          </div>
          <button type="button" onClick={openCreate} className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><Plus size={15} /> Event</button>
        </div>
      </header>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {view === 'Month' ? (
        <section aria-label="Monthly calendar" className="alad-calendar-surface overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <div key={day} className="py-2.5">{day}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {monthDays.map((day) => {
              const date = toDateKey(day)
              const inMonth = day.getMonth() === anchorDate.getMonth()
              const selected = date === toDateKey(anchorDate)
              const dayEvents = events.filter((event) => event.date === date)
              return (
                <div key={date} className={`min-h-24 border-b border-r border-slate-100 p-1.5 transition-colors last:border-r-0 sm:min-h-32 sm:p-2 ${inMonth ? 'hover:bg-slate-50/70' : 'bg-slate-50/50'}`}>
                  <button type="button" onClick={() => setAnchorDate(day)} aria-label={`Select ${formatDay(day)}`} className={`grid h-6 w-6 place-items-center rounded-full text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 ${selected ? 'bg-blue-600 font-bold text-white' : inMonth ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-300'}`}>{day.getDate()}</button>
                  <div className="mt-1 space-y-1">
                    {dayEvents.slice(0, 2).map((event) => <button key={event.id} type="button" onClick={() => { setAnchorDate(day); setView('Day') }} className={`block w-full truncate rounded border px-1.5 py-1 text-left text-[10px] font-semibold ${colorClasses[event.color]}`}>{event.time} {event.title}</button>)}
                    {dayEvents.length > 2 && <p className="px-1 text-[10px] text-slate-400">+{dayEvents.length - 2} more</p>}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ) : (
        <section aria-label={`${view} calendar`} className="alad-calendar-surface rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          {loading ? <p className="py-8 text-sm text-slate-500">Loading events...</p> : (
            <div className="space-y-3">
              {visibleDays.map((day) => {
                const date = toDateKey(day)
                const dayEvents = events.filter((event) => event.date === date).sort((a, b) => a.time.localeCompare(b.time))
                return (
                  <div key={date} className="grid gap-3 border-b border-slate-100 pb-3 last:border-0 sm:grid-cols-[150px_1fr]">
                    <button type="button" onClick={() => setAnchorDate(day)} className="self-start text-left text-sm font-semibold text-slate-700 hover:text-blue-700">{formatDay(day)}</button>
                    <div className="space-y-2">
                      {dayEvents.length === 0 ? <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-400">No events</p> : dayEvents.map((event) => (
                        <article key={event.id} className={`flex items-center gap-3 rounded-xl border px-3 py-3 ${colorClasses[event.color]}`}>
                          <span className="w-12 shrink-0 text-xs font-semibold">{event.time}</span>
                          <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold">{event.title}</h3><p className="mt-0.5 text-xs opacity-70">{event.duration}</p></div>
                          <button type="button" onClick={() => void deleteEvent(event.id)} aria-label={`Delete ${event.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg transition hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"><Trash2 size={14} /></button>
                        </article>
                      ))}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {!loading && events.length === 0 && <p className="text-center text-xs text-slate-400">No saved events yet. Add one to start filling your schedule.</p>}

      {createOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget) setCreateOpen(false) }}>
          <form onSubmit={(event) => void createEvent(event)} role="dialog" aria-modal="true" aria-labelledby="calendar-event-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">Schedule</p><h2 id="calendar-event-title" className="mt-1 text-lg font-bold text-slate-950">New event</h2></div><button type="button" onClick={() => setCreateOpen(false)} aria-label="Close event form" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X size={17} /></button></div>
            <div className="mt-5 space-y-3">
              <label className="block text-xs font-semibold text-slate-600">Title<input autoFocus required value={draft.title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">Date<input required type="date" value={draft.date} onChange={(event) => setDraft((current) => ({ ...current, date: event.target.value }))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label>
                <label className="block text-xs font-semibold text-slate-600">Time<input required type="time" value={draft.time} onChange={(event) => setDraft((current) => ({ ...current, time: event.target.value }))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-2 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">Duration<input required value={draft.duration} onChange={(event) => setDraft((current) => ({ ...current, duration: event.target.value }))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label>
                <label className="block text-xs font-semibold text-slate-600">Color<select value={draft.color} onChange={(event) => setDraft((current) => ({ ...current, color: event.target.value as CalendarEvent['color'] }))} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"><option value="blue">Blue</option><option value="violet">Violet</option><option value="amber">Amber</option><option value="emerald">Emerald</option></select></label>
              </div>
            </div>
            {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
            <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={() => setCreateOpen(false)} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button><button type="submit" className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700">Save event</button></div>
          </form>
        </div>
      )}
    </div>
  )
}
