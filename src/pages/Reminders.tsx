import { useCallback, useEffect, useState } from 'react'
import { Bell, Plus, Trash2 } from 'lucide-react'
import type { Reminder } from '../types/domain'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'

export function Reminders() {
  const [items, setItems] = useState<Reminder[]>([])
  const [title, setTitle] = useState('')
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [mutationError, setMutationError] = useState<string | null>(null)
  const [creating, setCreating] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)

  const loadReminders = useCallback(async () => {
    try {
      const result = await services.reminders.getReminders()

      if (result.success) {
        setItems(result.data)
        setLoadError(null)
      } else {
        setLoadError(result.error.message)
      }
    } catch {
      setLoadError('Failed to load reminders.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void loadReminders()
  }, [loadReminders])

  const add = async () => {
    const normalizedTitle = title.trim()
    if (!normalizedTitle || creating || pendingId !== null) return

    setCreating(true)
    setMutationError(null)
    try {
      const result = await services.reminders.createReminder({
        title: normalizedTitle,
        date: 'Today',
        time: '5:00 PM',
        repeat: 'None',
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

  const busy = creating || pendingId !== null

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Stay on track" title="Reminders" description="Keep important moments in view." />
      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{loadError}</span>
          <button type="button" onClick={() => {
            setLoading(true)
            setLoadError(null)
            void loadReminders()
          }}className="font-semibold underline">Retry loading</button>
        </div>
      )}
      {mutationError && <p role="alert" className="text-sm text-red-700">{mutationError}</p>}
      <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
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
                  <p className="mt-1 text-xs text-slate-400">{item.date} · {item.time} · {item.repeat}</p>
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
                className={`mt-5 h-9 rounded-xl px-3.5 text-xs font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50 ${item.completed ? 'bg-slate-100 text-slate-500' : 'bg-blue-50 text-blue-700'}`}
              >
                {item.completed ? 'Marked complete' : 'Mark complete'}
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