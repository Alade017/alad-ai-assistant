import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { AlertCircle, Check, Pencil, Plus, Search, Trash2, X } from 'lucide-react'
import type { Task } from '../types/domain'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'

type TaskFilter = 'All' | 'Pending' | 'Overdue' | 'Completed'

const TASK_CATEGORIES = ['Work', 'Personal', 'Design', 'Planning', 'Health', 'Finance', 'Other'] as const

function getTodayKey() {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function isTaskOverdue(task: Task, todayKey: string): boolean {
  if (task.completed) return false
  const candidate = task.dueDateISO ?? task.dueDate
  return /^\d{4}-\d{2}-\d{2}$/.test(candidate) && candidate < todayKey
}

export function Tasks() {
  const [searchParams, setSearchParams] = useSearchParams()
  const draftRef = useRef<HTMLInputElement>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<TaskFilter>('All')
  const [draft, setDraft] = useState('')
  const [draftCategory, setDraftCategory] = useState('Work')
  const [draftPriority, setDraftPriority] = useState<Task['priority']>('Medium')
  const [draftDueDate, setDraftDueDate] = useState(getTodayKey)
  const [creating, setCreating] = useState(false)
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [editing, setEditing] = useState<Task | null>(null)
  const [editTitle, setEditTitle] = useState('')
  const [editCategory, setEditCategory] = useState('Work')
  const [editPriority, setEditPriority] = useState<Task['priority']>('Medium')
  const [editDueDate, setEditDueDate] = useState('')
  const [editError, setEditError] = useState<string | null>(null)
  const [deleteTarget, setDeleteTarget] = useState<Task | null>(null)

  const todayKey = useMemo(() => getTodayKey(), [])

  const fetchTasks = useCallback(() => services.tasks.getTasks(), [])

  useEffect(() => {
    let active = true
    const unsubscribe = services.tasks.subscribe?.((updatedTasks) => {
      if (active) setTasks(updatedTasks)
    })

    fetchTasks()
      .then((result) => {
        if (!active) return
        if (result.ok) {
          setTasks(result.data)
          setLoadError(null)
        } else {
          setLoadError(result.error.message)
        }
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(cause instanceof Error ? cause.message : 'Tasks could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [fetchTasks])

  const retryLoad = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const result = await fetchTasks()
      if (result.ok) setTasks(result.data)
      else setLoadError(result.error.message)
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Tasks could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (searchParams.get('create') !== '1') return
    draftRef.current?.focus()
    setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  const visible = useMemo(() => tasks.filter((task) => {
    const query = search.trim().toLowerCase()
    const matchesSearch = !query || `${task.title} ${task.category} ${task.priority}`.toLowerCase().includes(query)
    const overdue = isTaskOverdue(task, todayKey)
    const matchesFilter = filter === 'All'
      || (filter === 'Completed' && task.completed)
      || (filter === 'Pending' && !task.completed)
      || (filter === 'Overdue' && overdue)
    return matchesSearch && matchesFilter
  }), [tasks, search, filter, todayKey])

  const overdueCount = useMemo(() => tasks.filter((task) => isTaskOverdue(task, todayKey)).length, [tasks, todayKey])

  const addTask = async () => {
    const title = draft.trim()
    if (!title || creating || pendingId !== null) return
    setCreating(true)
    setError(null)

    try {
      const dueDate = draftDueDate || todayKey
      const result = await services.tasks.createTask({
        title,
        category: draftCategory,
        priority: draftPriority,
        dueDate,
        dueDateISO: /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : null,
        completed: false,
        reminderIds: [],
        noteIds: [],
      })
      if (result.ok) {
        setTasks((current) => [result.data, ...current.filter((item) => item.id !== result.data.id)])
        setDraft('')
      } else {
        setError(result.error.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Task could not be created.')
    } finally {
      setCreating(false)
    }
  }

  const toggleTask = async (task: Task) => {
    if (creating || pendingId !== null) return
    setPendingId(task.id)
    setError(null)
    try {
      const updated = { ...task, completed: !task.completed }
      const result = await services.tasks.updateTask(updated)
      if (result.ok) setTasks((current) => current.map((item) => item.id === task.id ? result.data : item))
      else setError(result.error.message)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Task could not be updated.')
    } finally {
      setPendingId(null)
    }
  }

  const openEdit = (task: Task) => {
    setEditing(task)
    setEditTitle(task.title)
    setEditCategory(task.category)
    setEditPriority(task.priority)
    setEditDueDate(task.dueDateISO ?? task.dueDate)
    setEditError(null)
  }

  const saveEdit = async () => {
    if (!editing || pendingId !== null) return
    const title = editTitle.trim()
    if (!title) {
      setEditError('Task title is required.')
      return
    }
    setPendingId(editing.id)
    setEditError(null)
    setError(null)
    try {
      const dueDate = editDueDate.trim() || editing.dueDate
      const result = await services.tasks.updateTask({
        ...editing,
        title,
        category: editCategory.trim() || 'Work',
        priority: editPriority,
        dueDate,
        dueDateISO: /^\d{4}-\d{2}-\d{2}$/.test(dueDate) ? dueDate : null,
      })
      if (result.ok) {
        setTasks((current) => current.map((item) => item.id === result.data.id ? result.data : item))
        setEditing(null)
      } else {
        setEditError(result.error.message)
      }
    } catch (cause) {
      setEditError(cause instanceof Error ? cause.message : 'Task could not be updated.')
    } finally {
      setPendingId(null)
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || pendingId !== null) return
    setPendingId(deleteTarget.id)
    setError(null)
    try {
      const result = await services.tasks.deleteTask(deleteTarget.id)
      if (result.ok) {
        setTasks((current) => current.filter((task) => task.id !== result.data))
        setDeleteTarget(null)
      } else {
        setError(result.error.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Task could not be deleted.')
    } finally {
      setPendingId(null)
    }
  }

  const busy = creating || pendingId !== null

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader
        eyebrow="Your workspace"
        title="Tasks"
        description="Stay focused on what matters today."
        actions={
          <label className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
            <Search size={15} className="text-slate-400" />
            <input aria-label="Search tasks" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks" className="w-32 bg-transparent text-sm outline-none sm:w-44" />
          </label>
        }
      />

      <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter tasks">
        {(['All', 'Pending', 'Overdue', 'Completed'] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setFilter(item)}
            aria-pressed={filter === item}
            className={`inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${filter === item ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20' : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}
          >
            {item}
            {item === 'Overdue' && overdueCount > 0 && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${filter === 'Overdue' ? 'bg-white/20 text-white' : 'bg-red-50 text-red-600'}`}>{overdueCount}</span>
            )}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-sm">
        <div className="flex gap-2">
          <input
            ref={draftRef}
            aria-label="New task title"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => event.key === 'Enter' && void addTask()}
            placeholder="Add a new task"
            className="h-11 min-w-0 flex-1 rounded-xl bg-transparent px-3 text-sm outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-100"
          />
          <button
            type="button"
            onClick={() => void addTask()}
            disabled={busy || !draft.trim()}
            className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            aria-label="Add task"
          >
            <Plus size={18} />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 border-t border-slate-100 px-2 pt-2.5">
          <select aria-label="New task category" value={draftCategory} onChange={(event) => setDraftCategory(event.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-blue-300">
            {TASK_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
          </select>
          <select aria-label="New task priority" value={draftPriority} onChange={(event) => setDraftPriority(event.target.value as Task['priority'])} className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs text-slate-700 outline-none focus:border-blue-300">
            <option value="Low">Low priority</option>
            <option value="Medium">Medium priority</option>
            <option value="High">High priority</option>
          </select>
          <input type="date" aria-label="New task due date" value={draftDueDate} onChange={(event) => setDraftDueDate(event.target.value)} className="rounded-lg border border-slate-200 bg-slate-50 px-2 py-1 text-xs text-slate-700 outline-none focus:border-blue-300" />
        </div>
      </div>

      {loadError && (
        <div role="alert" className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{loadError}</span>
          <button type="button" onClick={() => void retryLoad()} className="font-semibold underline">Retry loading</button>
        </div>
      )}

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <section aria-label="Task list" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? (
          <p role="status" className="px-5 py-8 text-sm text-slate-500">Loading tasks...</p>
        ) : loadError ? null : visible.length === 0 ? (
          <div className="flex flex-col items-center px-6 py-14 text-center">
            <span className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-600"><Check size={19} /></span>
            <p className="text-sm font-semibold text-slate-700">Nothing to work on here</p>
            <p className="mt-1 text-xs text-slate-400">{tasks.length === 0 ? 'Add your first task above to get started.' : 'No tasks match this view.'}</p>
          </div>
        ) : visible.map((task) => {
          const overdue = isTaskOverdue(task, todayKey)
          return (
            <div key={task.id} className="group flex items-center gap-3 border-b border-slate-100 px-4 py-4 transition-colors last:border-0 hover:bg-slate-50/70 sm:px-5">
              <button
                type="button"
                disabled={busy}
                onClick={() => void toggleTask(task)}
                className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50 ${task.completed ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 text-transparent'}`}
                aria-label={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`}
              >
                <Check size={13} strokeWidth={3} />
              </button>
              <div className="min-w-0 flex-1">
                <p className={`truncate text-sm font-semibold ${task.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{task.title}</p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                  <span>{task.category}</span>
                  <span aria-hidden="true">·</span>
                  <span className={overdue ? 'inline-flex items-center gap-1 font-semibold text-red-600' : ''}>
                    {overdue && <AlertCircle size={11} />}
                    {overdue ? 'Overdue' : 'Due'} {task.dueDate}
                  </span>
                </p>
              </div>
              <span className={`hidden rounded-full px-2 py-1 text-[10px] font-semibold sm:block ${task.priority === 'High' ? 'bg-red-50 text-red-600' : task.priority === 'Medium' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{task.priority}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => openEdit(task)}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 transition hover:bg-blue-50 hover:text-blue-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50"
                aria-label={`Edit ${task.title}`}
              >
                <Pencil size={14} />
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => setDeleteTarget(task)}
                className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100 disabled:opacity-50"
                aria-label={`Delete ${task.title}`}
              >
                <Trash2 size={15} />
              </button>
            </div>
          )
        })}
      </section>

      {editing && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30 p-4" onMouseDown={(event) => { if (event.target === event.currentTarget && pendingId === null) setEditing(null) }}>
          <div role="dialog" aria-modal="true" aria-labelledby="edit-task-title" className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">Tasks</p>
                <h2 id="edit-task-title" className="mt-1 text-lg font-bold text-slate-950">Edit task</h2>
              </div>
              <button type="button" onClick={() => setEditing(null)} disabled={pendingId !== null} aria-label="Close edit task dialog" className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"><X size={17} /></button>
            </div>
            <div className="mt-4 space-y-3">
              <label className="block text-xs font-semibold text-slate-600">
                Title
                <input autoFocus value={editTitle} onChange={(event) => setEditTitle(event.target.value)} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs font-semibold text-slate-600">
                  Category
                  <input value={editCategory} onChange={(event) => setEditCategory(event.target.value)} list="task-categories-list" className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
                  <datalist id="task-categories-list">
                    {TASK_CATEGORIES.map((category) => <option key={category} value={category} />)}
                  </datalist>
                </label>
                <label className="block text-xs font-semibold text-slate-600">
                  Priority
                  <select value={editPriority} onChange={(event) => setEditPriority(event.target.value as Task['priority'])} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50">
                    <option value="Low">Low</option>
                    <option value="Medium">Medium</option>
                    <option value="High">High</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs font-semibold text-slate-600">
                Due date
                <input value={editDueDate} onChange={(event) => setEditDueDate(event.target.value)} type={/^\d{4}-\d{2}-\d{2}$/.test(editDueDate) ? 'date' : 'text'} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-400 focus:ring-4 focus:ring-blue-50" />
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

      {deleteTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-task-title" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <h2 id="delete-task-title" className="text-base font-bold text-slate-950">Delete task?</h2>
            <p className="mt-2 text-sm text-slate-600">“{deleteTarget.title}” will be removed from this browser.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={pendingId !== null} onClick={() => setDeleteTarget(null)} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
              <button type="button" disabled={pendingId !== null} onClick={() => void confirmDelete()} className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50">{pendingId !== null ? 'Deleting…' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
