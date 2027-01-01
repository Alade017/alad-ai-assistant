import { useMemo, useState } from 'react'
import { Check, Plus, Search, Trash2 } from 'lucide-react'
import type { Task } from '../types/domain'

const seed: Task[] = [
  { id: '1', title: 'Review Q4 planning brief', category: 'Work', priority: 'High', dueDate: 'Today', completed: false },
  { id: '2', title: 'Prepare client presentation', category: 'Design', priority: 'Medium', dueDate: 'Today', completed: false },
  { id: '3', title: 'Send weekly project update', category: 'Work', priority: 'Low', dueDate: 'Today', completed: true },
  { id: '4', title: 'Book Lisbon hotel', category: 'Personal', priority: 'Medium', dueDate: 'Jan 2', completed: false },
]

export function Tasks() {
  const [tasks, setTasks] = useState(seed)
  const [search, setSearch] = useState('')
  const [filter, setFilter] = useState<'All' | 'Pending' | 'Completed'>('All')
  const [draft, setDraft] = useState('')

  const visible = useMemo(() => tasks.filter((task) => {
    const matchesSearch = task.title.toLowerCase().includes(search.toLowerCase())
    const matchesFilter = filter === 'All' || (filter === 'Completed' ? task.completed : !task.completed)
    return matchesSearch && matchesFilter
  }), [tasks, search, filter])

  const addTask = () => {
    if (!draft.trim()) return
    setTasks((current) => [{ id: crypto.randomUUID(), title: draft.trim(), category: 'Work', priority: 'Medium', dueDate: 'Today', completed: false }, ...current])
    setDraft('')
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6 lg:p-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="mb-1 text-xs font-semibold uppercase tracking-[0.16em] text-blue-600">Your workspace</p><h2 className="text-2xl font-bold tracking-tight text-slate-950 sm:text-3xl">My tasks</h2><p className="mt-1.5 text-sm text-slate-500">Stay focused on what matters today.</p></div>
        <div className="flex items-center gap-2"><div className="flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50"><Search size={15} className="text-slate-400" /><input aria-label="Search tasks" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks" className="w-32 bg-transparent text-sm outline-none sm:w-44" /></div></div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1"><button type="button" onClick={() => setFilter('All')} aria-pressed={filter === 'All'} className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${filter === 'All' ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20' : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>All</button>{(['Pending','Completed'] as const).map((item) => <button key={item} type="button" onClick={() => setFilter(item)} aria-pressed={filter === item} className={`h-9 rounded-full px-4 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${filter === item ? 'bg-blue-600 text-white shadow-sm shadow-blue-600/20' : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50'}`}>{item}</button>)}</div>

      <div className="flex gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-sm"><input aria-label="New task title" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && addTask()} placeholder="Add a new task" className="h-11 min-w-0 flex-1 rounded-xl bg-transparent px-3 text-sm outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-100" /><button type="button" onClick={addTask} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label="Add task"><Plus size={18} /></button></div>

      <section aria-label="Task list" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {visible.length === 0 ? <div className="flex flex-col items-center px-6 py-14 text-center"><span className="mb-3 grid h-11 w-11 place-items-center rounded-2xl bg-blue-50 text-blue-600"><Check size={19} /></span><p className="text-sm font-semibold text-slate-700">Nothing to work on here</p><p className="mt-1 text-xs text-slate-400">No tasks match this view.</p></div> : visible.map((task) => (
          <div key={task.id} className="group flex items-center gap-3 border-b border-slate-100 px-4 py-4 transition-colors last:border-0 hover:bg-slate-50/70 sm:px-5">
            <button type="button" onClick={() => setTasks((current) => current.map((item) => item.id === task.id ? { ...item, completed: !item.completed } : item))} className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${task.completed ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 text-transparent'}`} aria-label={`${task.completed ? 'Reopen' : 'Complete'} ${task.title}`}><Check size={13} strokeWidth={3} /></button>
            <div className="min-w-0 flex-1"><p className={`truncate text-sm font-semibold ${task.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{task.title}</p><p className="mt-1 text-[11px] text-slate-400">{task.category} · Due {task.dueDate}</p></div>
            <span className={`hidden rounded-full px-2 py-1 text-[10px] font-semibold sm:block ${task.priority === 'High' ? 'bg-red-50 text-red-600' : task.priority === 'Medium' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{task.priority}</span>
            <button type="button" onClick={() => setTasks((current) => current.filter((item) => item.id !== task.id))} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100" aria-label={`Delete ${task.title}`}><Trash2 size={15} /></button>
          </div>
        ))}
      </section>
    </div>
  )
}
