import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Check, Plus, Search, Trash2 } from 'lucide-react'
import type { Task } from '../types/domain'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'

type TaskFilter = 'All' | 'Pending' | 'Completed'

export function Tasks() {
  const [searchParams, setSearchParams] = useSearchParams()
  const draftRef = useRef<HTMLInputElement>(null)
  const [tasks, setTasks] = useState<Task[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<TaskFilter>('All')
  const [draft, setDraft] = useState('')

  useEffect(() => {
    let active = true

    services.tasks.getTasks()
      .then((result) => {
        if (!active) return
        if (result.ok) setTasks(result.data)
        else setError(result.error.message)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Tasks could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (searchParams.get('create') !== '1') return
    draftRef.current?.focus()
    setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  const visible = tasks.filter((task) => {
    const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase())
    const matchesFilter = filter === 'All' || (filter === 'Completed' ? task.completed : !task.completed)
    return matchesSearch && matchesFilter
  })

  const addTask = async () => {
    const title = draft.trim()
    if (!title) return
    setError(null)

    try {
      const result = await services.tasks.createTask({
        title,
        category: 'Work',
        priority: 'Medium',
        dueDate: new Date().toISOString().slice(0, 10),
        completed: false,
        reminderIds: [],
        noteIds: [],
      })
      if (result.ok) {
        setTasks((current) => [result.data, ...current])
        setDraft('')
      } else {
        setError(result.error.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Task could not be created.')
    }
  }

  const toggleTask = async (task: Task) => {
    setError(null)
    try {
      const updated = { ...task, completed: !task.completed }
      const result = await services.tasks.updateTask(updated)
      if (result.ok) setTasks((current) => current.map((item) => item.id === task.id ? result.data : item))
      else setError(result.error.message)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Task could not be updated.')
    }
  }

  const deleteTask = async (id: string) => {
    setError(null)
    try {
      const result = await services.tasks.deleteTask(id)
      if (result.ok) setTasks((current) => current.filter((task) => task.id !== id))
      else setError(result.error.message)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Task could not be deleted.')
    }
  }

  return (
    <div className="alad-secondary-page alad-tasks-page mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Your workspace" title="Tasks" description="Stay focused on what matters today." actions={<label className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50"><Search size={15} className="text-slate-400" /><input aria-label="Search tasks" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks" className="w-32 bg-transparent text-sm outline-none sm:w-44" /></label>} />

      <div className="alad-task-filters flex gap-2 overflow-x-auto pb-1"><button type="button" onClick={() => setFilter('All')} aria-pressed={filter === 'All'} className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${filter === 'All' ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20' : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>All</button>{(['Pending','Completed'] as const).map((item) => <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item} className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${filter === item ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20' : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>{item}</button>)}</div>

      <div className="alad-task-composer flex gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"><input ref={draftRef} aria-label="New task title" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && addTask()} placeholder="Add a new task" className="h-11 min-w-0 flex-1 rounded-xl bg-transparent px-3 text-sm outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-100" /><button type="button" onClick={addTask} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label="Add task"><Plus size={18} /></button></div>

      {error && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <section aria-label="Task list" className="alad-task-list overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading ? <p className="px-5 py-8 text-sm text-slate-500">Loading tasks...</p> : visible.length === 0 ? <div className="flex flex-col items-center px-6 py-14 text-center"><span className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-600"><Check size={19} /></span><p className="text-sm font-semibold text-slate-700">Nothing to work on here</p><p className="mt-1 text-xs text-slate-400">No tasks match this view.</p></div> : visible.map((task) => (
          <div key={task.id} className="group flex items-center gap-3 border-b border-slate-100 px-4 py-4 transition-colors last:border-0 hover:bg-slate-50/70 sm:px-5">
            <button type="button" onClick={() => void toggleTask(task)} className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${task.completed ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 text-transparent'}`} aria-label={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`}><Check size={13} strokeWidth={3} /></button>
            <div className="min-w-0 flex-1"><p className={`truncate text-sm font-semibold ${task.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{task.title}</p><p className="mt-1 text-[11px] text-slate-400">{task.category} · Due {task.dueDate}</p></div>
            <span className={`hidden rounded-full px-2 py-1 text-[10px] font-semibold sm:block ${task.priority === 'High' ? 'bg-red-50 text-red-600' : task.priority === 'Medium' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{task.priority}</span>
            <button type="button" onClick={() => void deleteTask(task.id)} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100" aria-label={`Delete ${task.title}`}><Trash2 size={15} /></button>
          </div>
        ))}
      </section>
    </div>
  )
}
