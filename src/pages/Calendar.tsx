import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Bell, CheckSquare, ChevronLeft, ChevronRight, Pencil, Plus, Trash2, X } from 'lucide-react'
import type { CalendarEvent, Reminder, Task } from '../types/domain'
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
  const [tasks, setTasks] = useState<Task[]>([])
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [anchorDate, setAnchorDate] = useState(() => new Date())
  const [view, setView] = useState<CalendarView>('Month')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [modalOpen, setModalOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState({ title: '', date: toDateKey(new Date()), time: '09:00', duration: '30 min', color: 'blue' as CalendarEvent['color'] })

  const loadAll = useCallback(async () => {
    const [eventsResult, tasksResult, remindersResult] = await Promise.all([
      services.calendar.getEvents(),
      services.tasks.getTasks(),
      services.reminders.getReminders(),
    ])
    return { eventsResult, tasksResult, remindersResult }
  }, [])

  useEffect(() => {
    let active = true

    loadAll()
      .then(({ eventsResult, tasksResult, remindersResult }) => {
        if (!active) return
        if (eventsResult.ok) {
          setEvents(eventsResult.data)
          setLoadError(null)
        } else {
          setLoadError(eventsResult.error.message)
        }
        if (tasksResult.ok) setTasks(tasksResult.data)
        if (remindersResult.ok) setReminders(remindersResult.data)
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(cause instanceof Error ? cause.message : 'Calendar events could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [loadAll])

  useEffect(() => {
    if (!modalOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !saving) setModalOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [modalOpen, saving])

  const retryLoad = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const { eventsResult, tasksResult, remindersResult } = await loadAll()
      if (eventsResult.ok) setEvents(eventsResult.data)
      else setLoadError(eventsResult.error.message)
      if (tasksResult.ok) setTasks(tasksResult.data)
      if (remindersResult.ok) setReminders(remindersResult.data)
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Calendar events could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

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
    setEditingId(null)
    setDraft({ title: '', date: toDateKey(anchorDate), time: '09:00', duration: '30 min', color: 'blue' })
    setModalOpen(true)
  }

  const openEdit = (calendarEvent: CalendarEvent) => {
    setError(null)
    setEditingId(calendarEvent.id)
    setDraft({
      title: calendarEvent.title,
      date: calendarEvent.date,
      time: calendarEvent.time,
      duration: calendarEvent.duration,
      color: calendarEvent.color,
    })
    setModalOpen(true)
  }

  const saveEvent = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (saving) return
    const title = draft.title.trim()
    if (!title) {
      setError('Event title is required.')
      return
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) {
      setError('Please enter a valid date.')
      return
    }
    setSaving(true)
    setError(null)

    try {
      if (editingId) {
        const existing = events.find((item) => item.id === editingId)
        if (!existing) {
          setError('Event no longer exists.')
          return
        }
        const result = await services.calendar.updateEvent({ ...existing, ...draft, title })
        if (result.ok) {
          setEvents((current) => current.map((item) => item.id === result.data.id ? result.data : item))
          setAnchorDate(new Date(`${draft.date}T12:00:00`))
          setModalOpen(false)
          setEditingId(null)
        } else {
          setError(result.error.message)
        }
      } else {
        const result = await services.calendar.createEvent({ ...draft, title })
        if (result.ok) {
          setEvents((current) => [...current, result.data])
          setAnchorDate(new Date(`${draft.date}T12:00:00`))
          setModalOpen(false)
        } else {
          setError(result.error.message)
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Event could not be saved.')
    } finally {
      setSaving(false)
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
    <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6 lg:p-8">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Your schedule</p>
          <div className="flex flex-wrap items-center gap-2">
            <button type="button" onClick={() => movePeriod(-1)} aria-label={`Previous ${view.toLowerCase()}`} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><ChevronLeft size={16} /></button>
            <h2 className="min-w-52 text-xl font-bold tracking-tight text-slate-950 sm:text-2xl">{heading}</h2>
            <button type="button" onClick={() => movePeriod(1)} aria-label={`Next ${view.toLowerCase()}`} className="grid h-9 w-9 place-items-center rounded-xl border border-slate-200 bg-white text-slate-500 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><ChevronRight size={16} /></button>
            <button type="button" onClick={() => setAnchorDate(new Date())} className="h-9 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-600 shadow-sm transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">Today</button>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <div role="group" aria-label="Calendar view" className="flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
            {(['Month', 'Week', 'Day'] as const).map((item) => <button key={item} type="button" aria-pressed={view === item} onClick={() => setView(item)} className={`h-8 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200 ${view === item ? 'bg-blue-600 text-white shadow-sm' : 'text-slate-500 hover:bg-slate-50'}`}>{item}</button>)}
          </div>
          <button type="button" onClick={openCreate} className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><Plus size={15} /> Event</button>
        </div>
      </header>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{loadError}</span>
          <button type="button" onClick={() => void retryLoad()} className="font-semibold underline">Retry loading</button>
        </div>
      )}
      {error && !modalOpen && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {view === 'Month' ? (
        <section aria-label="Monthly calendar" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center text-[10px] font-bold uppercase tracking-wider text-slate-400">
            {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day) => <div key={day} className="py-2.5">{day}</div>)}
          </div>
          <div className="grid grid-cols-7">
            {monthDays.map((day) => {
              const date = toDateKey(day)
              const inMonth = day.getMonth() === anchorDate.getMonth()
              const selected = date === toDateKey(anchorDate)
              const dayEvents = events.filter((event) => event.date === date)
              const dayTasks = tasks.filter((task) => !task.completed && (task.dueDateISO === date || task.dueDate === date))
              const dayReminders = reminders.filter((reminder) => !reminder.completed && reminder.date === date)
              const totalCount = dayEvents.length + dayTasks.length + dayReminders.length
              return (
                <div key={date} className={`min-h-24 border-b border-r border-slate-100 p-1.5 transition-colors last:border-r-0 sm:min-h-32 sm:p-2 ${inMonth ? 'hover:bg-slate-50/70' : 'bg-slate-50/50'}`}>
                  <button type="button" onClick={() => setAnchorDate(day)} aria-label={`Select ${formatDay(day)}`} className={`grid h-6 w-6 place-items-center rounded-full text-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300 ${selected ? 'bg-blue-600 font-bold text-white' : inMonth ? 'text-slate-600 hover:bg-slate-100' : 'text-slate-300'}`}>{day.getDate()}</button>
                  <div className="mt-1 space-y-1">
                    {dayEvents.slice(0, 2).map((event) => <button key={event.id} type="button" onClick={() => { setAnchorDate(day); setView('Day') }} className={`block w-full truncate rounded border px-1.5 py-1 text-left text-[10px] font-semibold ${colorClasses[event.color]}`}>{event.time} {event.title}</button>)}
                    {dayEvents.length < 2 && dayTasks.slice(0, 2 - dayEvents.length).map((task) => (
                      <button key={task.id} type="button" onClick={() => { setAnchorDate(day); setView('Day') }} className="block w-full truncate rounded border border-slate-200 bg-slate-50 px-1.5 py-1 text-left text-[10px] font-medium text-slate-600">• {task.title}</button>
                    ))}
                    {dayEvents.length + dayTasks.length < 2 && dayReminders.slice(0, 2 - dayEvents.length - dayTasks.length).map((reminder) => (
                      <button key={reminder.id} type="button" onClick={() => { setAnchorDate(day); setView('Day') }} className="block w-full truncate rounded border border-amber-200 bg-amber-50/70 px-1.5 py-1 text-left text-[10px] font-medium text-amber-700">⏰ {reminder.title}</button>
                    ))}
                    {totalCount > 2 && <p className="px-1 text-[10px] text-slate-400">+{totalCount - 2} more</p>}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      ) : (
        <section aria-label={`${view} calendar`} className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          {loading ? <p role="status" className="py-8 text-sm text-slate-500">Loading events...</p> : (
            <div className="space-y-3">
              {visibleDays.map((day) => {
                const date = toDateKey(day)
                const dayEvents = events.filter((event) => event.date === date).sort((a, b) => a.time.localeCompare(b.time))
                const dayTasks = tasks.filter((task) => !task.completed && (task.dueDateISO === date || task.dueDate === date))
                const dayReminders = reminders.filter((reminder) => !reminder.completed && reminder.date === date)
                const hasItems = dayEvents.length > 0 || dayTasks.length > 0 || dayReminders.length > 0
                return (
                  <div key={date} className="grid gap-3 border-b border-slate-100 pb-3 last:border-0 sm:grid-cols-[150px_1fr]">
                    <button type="button" onClick={() => setAnchorDate(day)} className="self-start text-left text-sm font-semibold text-slate-700 hover:text-blue-700">{formatDay(day)}</button>
                    <div className="space-y-2">
                      {!hasItems ? <p className="rounded-lg bg-slate-50 px-3 py-3 text-xs text-slate-400">No events</p> : (
                        <>
                          {dayEvents.map((event) => (
                            <article key={event.id} className={`flex items-center gap-3 rounded-xl border px-3 py-3 ${colorClasses[event.color]}`}>
                              <span className="w-12 shrink-0 text-xs font-semibold">{event.time}</span>
                              <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold">{event.title}</h3><p className="mt-0.5 text-xs opacity-70">{event.duration}</p></div>
                              <button type="button" onClick={() => openEdit(event)} aria-label={`Edit ${event.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg transition hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"><Pencil size={13} /></button>
                              <button type="button" onClick={() => void deleteEvent(event.id)} aria-label={`Delete ${event.title}`} className="grid h-8 w-8 shrink-0 place-items-center rounded-lg transition hover:bg-white/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-current"><Trash2 size={14} /></button>
                            </article>
                          ))}
                          {dayTasks.map((task) => (
                            <div key={task.id} className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-slate-700">
                              <CheckSquare size={15} className="shrink-0 text-slate-400" />
                              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{task.title}</p><p className="text-[11px] text-slate-400">Task · {task.category} · {task.priority}</p></div>
                            </div>
                          ))}
                          {dayReminders.map((reminder) => (
                            <div key={reminder.id} className="flex items-center gap-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3 py-2.5 text-amber-800">
                              <Bell size={15} className="shrink-0 text-amber-600" />
                              <div className="min-w-0 flex-1"><p className="truncate text-sm font-medium">{reminder.title}</p><p className="text-[11px] text-amber-700/70">Reminder · {reminder.time} · {reminder.repeat}</p></div>
                            </div>
                          ))}
                        </>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>
      )}

      {!loading && events.length === 0 && <p className="text-center text-xs text-slate-400">No saved events yet. Add one to start filling your schedule.</p>}

      {modalOpen && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) setModalOpen(false) }}>
          <form onSubmit={(event) => void saveEvent(event)} role="dialog" aria-modal="true" aria-labelledby="calendar-event-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div><p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">Schedule</p><h2 id="calendar-event-title" className="mt-1 text-lg font-bold text-slate-950">{editingId ? 'Edit event' : 'New event'}</h2></div>
              <button type="button" disabled={saving} onClick={() => setModalOpen(false)} aria-label="Close event form" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X size={17} /></button>
            </div>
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
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={saving} onClick={() => setModalOpen(false)} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
              <button type="submit" disabled={saving} className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{saving ? 'Saving…' : editingId ? 'Save changes' : 'Save event'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
