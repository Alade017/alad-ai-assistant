import { useCallback, useEffect, useMemo, useState } from 'react'
import { Bell, Calendar, Clock, Pencil, Plus, Repeat, Trash2, X } from 'lucide-react'
import type { Reminder } from '../types/domain'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'

type ReminderFilter = 'All' | 'Upcoming' | 'Past' | 'Completed'

function getTodayKey() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isPastReminder(item: Reminder, todayKey: string): boolean {
  if (item.completed) return false
  if (item.scheduledAt) {
    const timestamp = Date.parse(item.scheduledAt)
    if (Number.isFinite(timestamp)) return timestamp < Date.now()
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(item.date)) {
    if (item.date < todayKey) return true
    if (item.date > todayKey) return false
    if (/^\d{2}:\d{2}$/.test(item.time)) {
      const [h, m] = item.time.split(':').map(Number)
      const now = new Date()
      return h * 60 + m < now.getHours() * 60 + now.getMinutes()
    }
  }
  return false
}

export function Reminders() {
  const [items, setItems] = useState<Reminder[]>([])
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(getTodayKey)
  const [time, setTime] = useState('17:00')
  const [repeat, setRepeat] = useState<Reminder['repeat']>('None')
  const [filter, setFilter] = useState<ReminderFilter>('All')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Reminder | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editDate, setEditDate] = useState('')
  const [editTime, setEditTime] = useState('')
  const [editRepeat, setEditRepeat] = useState<Reminder['repeat']>('None')
  const [editError, setEditError] = useState<string | null>(null)

  const fetchReminders = useCallback(async () => {
    const result = await services.reminders.getReminders()
    return result
  }, [])

  useEffect(() => {
    let active = true

    fetchReminders()
      .then((result) => {
        if (!active) return
        if (result.ok) {
          setItems(result.data)
          setLoadError(null)
        } else {
          setLoadError(result.error.message)
        }
      })
      .catch((error: unknown) => {
        if (!active) return
        setLoadError(error instanceof Error ? error.message : 'Failed to load reminders.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [fetchReminders])

  const retryLoad = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const result = await fetchReminders()
      if (result.ok) {
        setItems(result.data)
        setLoadError(null)
      } else {
        setLoadError(result.error.message)
      }
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Failed to load reminders.')
    } finally {
      setLoading(false)
    }
  }

  const todayKey = useMemo(() => getTodayKey(), [])

  const visibleItems = useMemo(() => items.filter((item) => {
    if (filter === 'Completed') return item.completed
    if (filter === 'Past') return isPastReminder(item, todayKey)
    if (filter === 'Upcoming') return !item.completed && !isPastReminder(item, todayKey)
    return true
  }), [items, filter, todayKey])

  const add = async () => {
    const normalizedTitle = title.trim()
    if (!normalizedTitle || creating || pendingId !== null) return

    setCreating(true)
    setMutationError(null)
    try {
      const result = await services.reminders.createReminder({
        title: normalizedTitle,
        date: date || 'Today',
        time: time || '5:00 PM',
        repeat,
        completed: false,
      })
      if (!result.ok) {
        setMutationError(result.error.message)
        return
      }
      setItems((current) => [result.data, ...current])
      setTitle('')
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : 'Reminder could not be created.')
    } finally {
      setCreating(false)
    }
  }

  const remove = async (id: string) => {
    if (creating || pendingId !== null) return

    setPendingId(id)
    setMutationError(null)
    try {
      const result = await services.reminders.deleteReminder(id)
      if (!result.ok) {
        setMutationError(result.error.message)
        return
      }
      setItems((current) => current.filter((entry) => entry.id !== result.data))
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : 'Reminder could not be deleted.')
    } finally {
      setPendingId(null)
    }
  }

  const toggleComplete = async (item: Reminder) => {
    if (creating || pendingId !== null) return

    setPendingId(item.id)
    setMutationError(null)
    try {
      const result = await services.reminders.updateReminder({ ...item, completed: !item.completed })
      if (!result.ok) {
        setMutationError(result.error.message)
        return
      }
      setItems((current) => current.map((entry) => entry.id === result.data.id ? result.data : entry))
    } catch (error) {
      setMutationError(error instanceof Error ? error.message : 'Reminder could not be updated.')
    } finally {
      setPendingId(null)
    }
  }

  const openEdit = (item: Reminder) => {
    setEditing(item)
    setEditTitle(item.title)
    setEditDate(item.date)
    setEditTime(item.time)
    setEditRepeat(item.repeat)
    setEditError(null)
  }

  const saveEdit = async () => {
    if (!editing || pendingId !== null) return
    const normalizedTitle = editTitle.trim()
    if (!normalizedTitle) {
      setEditError('Reminder title is required.')
      return
    }

    setPendingId(editing.id)
    setEditError(null)
    setMutationError(null)
    try {
      const result = await services.reminders.updateReminder({
        ...editing,
        title: normalizedTitle,
        date: editDate.trim() || editing.date,
        time: editTime.trim() || editing.time,
        repeat: editRepeat,
      })
      if (!result.ok) {
        setEditError(result.error.message)
        return
      }
      setItems((current) => current.map((entry) => entry.id === result.data.id ? result.data : entry))
      setEditing(null)
    } catch (error) {
      setEditError(error instanceof Error ? error.message : 'Reminder could not be updated.')
    } finally {
      setPendingId(null)
    }
  }

  const busy = creating || pendingId !== null

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Stay on track" title="Reminders" description="Keep important moments in view." />
      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{loadError}</span>
          <button type="button" onClick={() => void retryLoad()} className="font-semibold underline">Retry loading</button>
        </div>
      )}
      {mutationError && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{mutationError}</p>}

      <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
        <div className="flex gap-2">
          <input
            aria-label="New reminder title"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && void add()}
            placeholder="New reminder"
            className="h-11 min-w-0 flex-1 rounded-xl bg-transparent px-3 text-sm outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-100"
          />
          <button
            type="button"
            onClick={() => void add()}
            disabled={busy || !title.trim()}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Add reminder"
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 px-2 pt-2.5">
          <label className="flex items-center gap-1.5 text-xs text-slate-500">
            <Calendar size={13} className="text-slate-400" />
            <input type="date" aria-label="Reminder date" value={date} onChange={(event) => setDate(event.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 outline-none focus:border-blue-300" />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-500">
            <Clock size={13} className="text-slate-400" />
            <input type="time" aria-label="Reminder time" value={time} onChange={(event) => setTime(event.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 outline-none focus:border-blue-300" />
          </label>
          <label className="flex items-center gap-1.5 text-xs text-slate-500">
            <Repeat size={13} className="text-slate-400" />
            <select aria-label="Reminder repeat" value={repeat} onChange={(event) => setRepeat(event.target.value as Reminder['repeat'])} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 outline-none focus:border-blue-300">
              <option value="None">Does not repeat</option>
              <option value="Daily">Daily</option>
              <option value="Weekly">Weekly</option>
              <option value="Monthly">Monthly</option>
            </select>
          </label>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter reminders">
        {(['All', 'Upcoming', 'Past', 'Completed'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            aria-pressed={filter === item}
            className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${filter === item ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20' : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}
          >
            {item}
          </button>
        ))}
      </div>

      {loading ? (
        <div role="status" className="py-16 text-center text-sm text-slate-500">Loading reminders…</div>
      ) : loadError ? null : visibleItems.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {visibleItems.map((item) => {
            const past = isPastReminder(item, todayKey)
            return (
              <article
                key={item.id}
                className={`group rounded-2xl border bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-within:border-blue-200 focus-within:shadow-md ${past ? 'border-amber-200' : 'border-slate-200'}`}
              >
                <div className="flex items-start gap-3">
                  <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ring-1 ${past ? 'bg-amber-50 text-amber-600 ring-amber-100' : 'bg-blue-50 text-blue-600 ring-blue-100'}`}>
                    <Bell size={17} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <h3 className={`text-sm font-semibold ${item.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                      {item.title}
                    </h3>
                    <p className="mt-1 text-xs text-slate-400">
                      {item.date} · {item.time} · {item.repeat}
                      {past && <span className="ml-1.5 font-semibold text-amber-600">· Past</span>}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEdit(item)}
                      disabled={busy}
                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 transition hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={`Edit ${item.title}`}
                    >
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      onClick={() => void remove(item.id)}
                      disabled={busy}
                      className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100 disabled:cursor-not-allowed disabled:opacity-50"
                      aria-label={`Delete ${item.title}`}
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => void toggleComplete(item)}
                  disabled={busy}
                  aria-pressed={item.completed}
                  className={`mt-5 h-9 rounded-xl px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50 ${item.completed ? 'bg-slate-100 text-slate-500' : 'bg-blue-50 text-blue-700'}`}
                >
                  {item.completed ? 'Marked complete' : 'Mark complete'}
                </button>
              </article>
            )
          })}
        </div>
      ) : (
        <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center" aria-labelledby="reminders-empty-title">
          <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
            <Bell size={20} />
          </span>
          <h3 id="reminders-empty-title" className="text-base font-semibold text-slate-900">
            {items.length === 0 ? "You're all caught up" : `No ${filter.toLowerCase()} reminders`}
          </h3>
          <p className="mt-1.5 max-w-sm text-sm leading-6 text-slate-500">
            {items.length === 0
              ? 'There are no reminders to show. Add a reminder above to keep your next important moment in view.'
              : 'Try switching filters or add a new reminder above.'}
          </p>
        </section>
      )}

      {editing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && pendingId === null) setEditing(null) }}>
          <div role="dialog" aria-modal="true" aria-labelledby="edit-reminder-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">Reminders</p>
                <h2 id="edit-reminder-title" className="mt-1 text-lg font-bold text-slate-950">Edit reminder</h2>
              </div>
              <button type="button" onClick={() => setEditing(null)} disabled={pendingId !== null} aria-label="Close edit reminder dialog" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X size={17} /></button>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-600">
                Title
                <input autoFocus value={editTitle} onChange={(event) => setEditTitle(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">
                  Date
                  <input value={editDate} onChange={(event) => setEditDate(event.target.value)} type={/^\d{4}-\d{2}-\d{2}$/.test(editDate) ? 'date' : 'text'} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Time
                  <input value={editTime} onChange={(event) => setEditTime(event.target.value)} type={/^\d{2}:\d{2}$/.test(editTime) ? 'time' : 'text'} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
                </label>
              </div>
              <label className="block text-xs font-semibold text-slate-600">
                Repeat
                <select value={editRepeat} onChange={(event) => setEditRepeat(event.target.value as Reminder['repeat'])} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50">
                  <option value="None">None</option>
                  <option value="Daily">Daily</option>
                  <option value="Weekly">Weekly</option>
                  <option value="Monthly">Monthly</option>
                </select>
              </label>
            </div>
            {editError && <p role="alert" className="mt-3 text-sm text-red-700">{editError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={pendingId !== null} onClick={() => setEditing(null)} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
              <button type="button" disabled={pendingId !== null} onClick={() => void saveEdit()} className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-50">{pendingId !== null ? 'Saving…' : 'Save changes'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
