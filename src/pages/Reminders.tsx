import { useCallback, useEffect, useState } from 'react'
import { Bell, CalendarClock, Check, Plus, Trash2 } from 'lucide-react'
import type { Reminder } from '../types/domain'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'

function localDateValue(date: Date) { return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-') }
function nextTimeValue(date: Date) { const next = new Date(date); next.setMinutes(Math.ceil(next.getMinutes() / 15) * 15, 0, 0); return String(next.getHours()).padStart(2, '0') + ':' + String(next.getMinutes()).padStart(2, '0') }
function formatSchedule(item: Reminder) { if (item.scheduledAt) { const scheduled = new Date(item.scheduledAt); if (Number.isFinite(scheduled.getTime())) return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short', ...(item.timeZone ? { timeZone: item.timeZone } : {}) }).format(scheduled) } return item.date + ' · ' + item.time }

export function Reminders() {
  const [items, setItems] = useState<Reminder[]>([])
  const [title, setTitle] = useState('')
  const [date, setDate] = useState(() => localDateValue(new Date()))
  const [time, setTime] = useState(() => nextTimeValue(new Date()))
  const [repeat, setRepeat] = useState<Reminder['repeat']>('None')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)

  const loadReminders = useCallback(async () => {
    setLoadError(null)
    try {
      const result = await services.reminders.getReminders()
      if (result.ok) setItems(result.data)
      else setLoadError(result.error.message)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Reminders could not be loaded.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    services.reminders.getReminders()
      .then((result) => {
        if (!active) return
        if (result.ok) setItems(result.data)
        else setLoadError(result.error.message)
      })
      .catch((error: unknown) => {
        if (active) setLoadError(error instanceof Error ? error.message : 'Reminders could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const add = async () => {
    const normalizedTitle = title.trim()
    if (!normalizedTitle || !date || !time || creating || pendingId !== null) return

    setCreating(true)
    setMutationError(null)
    try {
      const result = await services.reminders.createReminder({
        title: normalizedTitle,
        date,
        time,
        scheduledAt: new Date(date + 'T' + time + ':00').toISOString(),
        timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
        repeat,
        completed: false,
      })
      if (!result.ok) {
        setMutationError(result.error.message)
        return
      }
      setItems((current) => [result.data, ...current])
      setTitle('')
      setDate(localDateValue(new Date()))
      setTime(nextTimeValue(new Date()))
      setRepeat('None')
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

  const busy = creating || pendingId !== null

  return (
    <div className="alad-secondary-page alad-reminders-page mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Stay on track" title="Reminders" description="Keep important moments in view." />
      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{loadError}</span>
          <button type="button" onClick={() => { setLoading(true); void loadReminders() }} className="font-semibold underline">Retry loading</button>
        </div>
      )}
      {mutationError && <p role="alert" className="text-sm text-red-700">{mutationError}</p>}
      <form className="alad-reminder-composer grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5" onSubmit={(event) => { event.preventDefault(); void add() }}>
        <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Reminder title
          <input aria-label="New reminder title" required value={title} onChange={(event) => setTitle(event.target.value)} placeholder="e.g. Submit project proposal" className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Date<input aria-label="Reminder date" type="date" required value={date} onChange={(event) => setDate(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label>
          <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Time<input aria-label="Reminder time" type="time" required value={time} onChange={(event) => setTime(event.target.value)} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" /></label>
          <label className="grid gap-1.5 text-xs font-semibold text-slate-600">Repeat<select aria-label="Reminder repeat" value={repeat} onChange={(event) => setRepeat(event.target.value as "None" | "Daily" | "Weekly" | "Monthly")} className="h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50"><option value="None">Does not repeat</option><option value="Daily">Daily</option><option value="Weekly">Weekly</option><option value="Monthly">Monthly</option></select></label>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3"><p className="flex items-center gap-2 text-xs text-slate-400"><CalendarClock size={15} /> Uses your device timezone</p><button type="submit" disabled={busy || !title.trim()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white shadow-sm transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50"><Plus size={15} /> Add reminder</button></div>
      </form>
      {loading ? (
        <div role="status" className="py-16 text-center text-sm text-slate-500">Loading reminders…</div>
      ) : loadError ? null : items.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          {items.map((item) => (
            <article
              key={item.id}
              className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-md focus-within:border-blue-200 focus-within:shadow-md"
            >
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
                  <Bell size={17} />
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className={`text-sm font-semibold ${item.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs text-slate-400">{formatSchedule(item)}</p>
                </div>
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
              <button
                type="button"
                onClick={() => void toggleComplete(item)}
                disabled={busy}
                aria-pressed={item.completed}
                className={`mt-5 inline-flex h-9 items-center gap-2 rounded-xl px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50 ${item.completed ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'}`}
              >
                <Check size={14} /> {item.completed ? 'Marked complete' : 'Mark complete'}
              </button>
            </article>
          ))}
        </div>
      ) : (
        <section className="flex min-h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 bg-white px-6 py-12 text-center" aria-labelledby="reminders-empty-title">
          <span className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600 ring-1 ring-blue-100">
            <Bell size={20} />
          </span>
          <h3 id="reminders-empty-title" className="text-base font-semibold text-slate-900">You're all caught up</h3>
          <p className="mt-1.5 max-w-sm text-sm leading-6 text-slate-500">
            There are no reminders to show. Add a reminder above to keep your next important moment in view.
          </p>
        </section>
      )}
    </div>
  )
}
