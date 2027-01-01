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
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div><h2 className="text-xl font-bold text-slate-950">My tasks</h2><p className="mt-1 text-sm text-slate-500">Stay focused on what matters today.</p></div>
        <div className="flex items-center gap-2"><div className="flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3"><Search size={15} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search tasks" className="w-32 bg-transparent text-sm outline-none sm:w-44" /></div></div>
      </div>

      <div className="mb-4 flex gap-2 overflow-x-auto"><button type="button" onClick={() => setFilter('All')} className={`h-9 rounded-lg px-3 text-xs font-semibold ${filter === 'All' ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>All</button>{(['Pending','Completed'] as const).map((item) => <button key={item} type="button" onClick={() => setFilter(item)} className={`h-9 rounded-lg px-3 text-xs font-semibold ${filter === item ? 'bg-slate-900 text-white' : 'border border-slate-200 bg-white text-slate-600'}`}>{item}</button>)}</div>

      <div className="mb-4 flex gap-2"><input aria-label="New task title" value={draft} onChange={(event) => setDraft(event.target.value)} onKeyDown={(event) => event.key === 'Enter' && addTask()} placeholder="Add a new task" className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-4 text-sm outline-none focus:border-blue-300" /><button type="button" onClick={addTask} className="grid h-11 w-11 place-items-center rounded-xl bg-blue-600 text-white hover:bg-blue-700" aria-label="Add task"><Plus size={18} /></button></div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {visible.length === 0 ? <div className="p-10 text-center text-sm text-slate-500">No tasks match this view.</div> : visible.map((task) => (
          <div key={task.id} className="group flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 last:border-0">
            <button type="button" onClick={() => setTasks((current) => current.map((item) => item.id === task.id ? { ...item, completed: !item.completed } : item))} className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${task.completed ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 text-transparent'}`} aria-label="Toggle task"><Check size={13} strokeWidth={3} /></button>
            <div className="min-w-0 flex-1"><p className={`truncate text-sm font-semibold ${task.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{task.title}</p><p className="mt-1 text-[11px] text-slate-400">{task.category} · Due {task.dueDate}</p></div>
            <span className={`hidden rounded-full px-2 py-1 text-[10px] font-semibold sm:block ${task.priority === 'High' ? 'bg-red-50 text-red-600' : task.priority === 'Medium' ? 'bg-amber-50 text-amber-700' : 'bg-slate-100 text-slate-500'}`}>{task.priority}</span>
            <button type="button" onClick={() => setTasks((current) => current.filter((item) => item.id !== task.id))} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label={`Delete ${task.title}`}><Trash2 size={15} /></button>
          </div>
        ))}
      </section>
    </div>
  )
}
