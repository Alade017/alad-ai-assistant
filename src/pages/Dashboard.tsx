import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  Bell,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  MessageSquareText,
  Plus,
  Sparkles,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { getGreeting, getProfile } from '../data/profile'
import { AladSymbol } from '../components/branding/AladLogo'
import { conversationManager, type ConversationManagerState } from '../services/conversationManager'
import { services } from '../services/serviceRegistry'
import type { Reminder, Task } from '../types/domain'

export function Dashboard() {
  const navigate = useNavigate()
  const [tasks, setTasks] = useState<Task[]>([])
  const [reminders, setReminders] = useState<Reminder[]>([])
  const [conversationState, setConversationState] = useState<ConversationManagerState>(conversationManager.getSnapshot())
  const [loadingTasks, setLoadingTasks] = useState(true)
  const [loadingReminders, setLoadingReminders] = useState(true)
  const [taskError, setTaskError] = useState<string | null>(null)
  const profile = getProfile()
  const greeting = getGreeting()
  const today = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()), [])
  const completedTasks = tasks.filter((task) => task.completed).length
  const completionPercent = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0
  const upcomingReminders = reminders.filter((reminder) => !reminder.completed).slice(0, 3)

  useEffect(() => {
    let active = true
    const unsubscribeTasks = services.tasks.subscribe?.((updatedTasks) => {
      if (active) setTasks(updatedTasks)
    })

    services.tasks.getTasks()
      .then((result) => {
        if (!active) return
        if (result.ok) setTasks(result.data)
        else setTaskError(result.error.message)
      })
      .catch((cause: unknown) => {
        if (active) setTaskError(cause instanceof Error ? cause.message : 'Tasks could not be loaded.')
      })
      .finally(() => {
        if (active) setLoadingTasks(false)
      })

    services.reminders.getReminders()
      .then((result) => {
        if (!active) return
        if (result.ok) setReminders(result.data)
      })
      .finally(() => {
        if (active) setLoadingReminders(false)
      })

    const unsubscribeConversations = conversationManager.subscribe(setConversationState)
    void conversationManager.load()

    return () => {
      active = false
      unsubscribeTasks?.()
      unsubscribeConversations()
    }
  }, [])

  const toggleTask = async (task: Task) => {
    setTaskError(null)
    try {
      const result = await services.tasks.updateTask({ ...task, completed: !task.completed })
      if (result.ok) {
        setTasks((current) => current.map((item) => item.id === task.id ? result.data : item))
      } else {
        setTaskError(result.error.message)
      }
    } catch (cause) {
      setTaskError(cause instanceof Error ? cause.message : 'Task could not be updated.')
    }
  }

  const openConversation = (id: string) => {
    conversationManager.open(id)
    navigate('/assistant')
  }

  const createConversation = async () => {
    const conversation = await conversationManager.create()
    if (conversation) navigate('/assistant')
  }

  return (
    <div className="alad-dashboard mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500">{today}</p>
            <h2 className="mt-1 text-[26px] font-bold tracking-tight text-slate-950 sm:text-[30px]">{greeting}{profile.name !== 'Guest' ? `, ${profile.name.split(' ')[0]}` : ''}</h2>
          </div>
          <button type="button" onClick={() => navigate('/tasks?create=1')} className="flex h-10 shrink-0 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label="Add task">
            <Plus size={16} /> <span className="hidden sm:inline">Add task</span>
          </button>
        </div>

        <section className="alad-dashboard-hero mb-5 grid min-w-0 gap-4 overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-white via-white to-blue-50/70 p-5 shadow-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-center md:p-6">
          <div className="flex min-w-0 items-start gap-4">
            <span className="hidden h-12 w-12 shrink-0 place-items-center rounded-2xl border border-blue-100 bg-white shadow-sm sm:grid"><AladSymbol size={38} /></span>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">Ask ALAD</p>
              <h3 className="mt-1 text-lg font-bold text-slate-950">What would you like to accomplish?</h3>
              <button type="button" onClick={() => navigate('/assistant')} className="group mt-4 flex h-11 w-full max-w-[470px] min-w-0 items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-left text-sm text-slate-500 shadow-sm transition hover:border-blue-200 hover:bg-blue-50/50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">
                <MessageSquareText size={17} className="shrink-0" />
                <span className="min-w-0 flex-1 truncate">Ask about a task, plan, or document…</span>
                <ArrowRight size={16} className="shrink-0 text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </button>
            </div>
          </div>
          <button type="button" onClick={() => navigate('/assistant')} className="hidden h-10 shrink-0 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm shadow-blue-100 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 md:flex">
            Open assistant <ArrowRight size={16} />
          </button>
        </section>

        {taskError && <p role="alert" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{taskError}</p>}

        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,.55fr)]">
          <div className="min-w-0 space-y-5">
            <section className="alad-dashboard-card min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3">
                <div><h3 className="font-bold text-slate-950">Today’s tasks</h3><p className="mt-0.5 text-xs text-slate-400">{tasks.length} items · {completedTasks} completed</p></div>
                <button type="button" onClick={() => navigate('/tasks')} className="shrink-0 rounded-md text-xs font-semibold text-blue-600 transition hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">View all</button>
              </div>
              <div className="space-y-1">
                {loadingTasks ? <p className="px-2 py-5 text-sm text-slate-400">Loading tasks…</p> : tasks.length === 0 ? <div className="px-2 py-5"><p className="text-sm text-slate-500">No tasks yet.</p><button type="button" onClick={() => navigate('/tasks?create=1')} className="mt-2 text-xs font-semibold text-blue-700 hover:text-blue-800">Create your first task</button></div> : tasks.slice(0, 4).map((task) => (
                  <div key={task.id} className="group flex min-w-0 items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-slate-50 focus-within:bg-slate-50">
                    <button type="button" onClick={() => void toggleTask(task)} aria-label={`${task.completed ? 'Mark incomplete' : 'Mark complete'}: ${task.title}`} aria-pressed={task.completed} className={`grid h-6 w-6 shrink-0 place-items-center rounded-md border transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${task.completed ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-transparent hover:border-blue-400'}`}>
                      <Check size={13} strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${task.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{task.title}</p>
                      <p className="mt-0.5 truncate text-[11px] text-slate-400">{task.category} · Due {task.dueDate}</p>
                    </div>
                    <span className="hidden shrink-0 items-center gap-1 text-xs text-slate-400 sm:flex"><Clock3 size={12} />{task.priority}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="grid min-w-0 gap-4 lg:grid-cols-2">
              <div className="alad-dashboard-card min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between"><h3 className="font-bold text-slate-950">Upcoming</h3><CalendarDays size={17} className="text-slate-400" /></div>
                <div className="mt-4 space-y-2">
                  {loadingReminders ? (
                    <p className="py-4 text-xs text-slate-400">Loading reminders…</p>
                  ) : upcomingReminders.length === 0 ? (
                    <div className="py-3">
                      <p className="text-sm text-slate-500">No upcoming reminders.</p>
                      <button type="button" onClick={() => navigate('/reminders')} className="mt-2 text-xs font-semibold text-blue-700 hover:text-blue-800">Add a reminder</button>
                    </div>
                  ) : upcomingReminders.map((reminder) => (
                    <button key={reminder.id} type="button" onClick={() => navigate('/reminders')} className="flex min-w-0 w-full items-center gap-3 rounded-xl px-1.5 py-2 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">
                      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-500"><Bell size={16} /></span>
                      <span className="min-w-0 flex-1"><span className="block truncate text-sm font-medium text-slate-800">{reminder.title}</span><span className="block text-[11px] text-slate-400">{reminder.date} · {reminder.time}</span></span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="alad-dashboard-card min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between gap-3"><div><h3 className="font-bold text-slate-950">Today’s progress</h3><p className="mt-0.5 text-xs text-slate-400">Based on your tasks</p></div><CheckCircle2 size={17} className="shrink-0 text-blue-600" /></div>
                <div className="mt-5 flex items-end justify-between gap-3"><p className="text-3xl font-bold tracking-tight text-slate-950">{completionPercent}%</p><p className="pb-1 text-right text-xs text-slate-500">{completedTasks} of {tasks.length} complete</p></div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Today's task completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPercent}><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-500 transition-[width] duration-300" style={{ width: `${completionPercent}%` }} /></div>
                <p className="mt-3 text-xs text-slate-500">{tasks.length - completedTasks === 0 ? 'You have completed every planned task.' : `${tasks.length - completedTasks} task${tasks.length - completedTasks === 1 ? '' : 's'} left on your list.`}</p>
              </div>
            </section>
          </div>

          <div className="min-w-0 space-y-5">
            <section className="alad-dashboard-card min-w-0 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between gap-3"><h3 className="font-bold text-slate-950">Recent conversations</h3><button type="button" onClick={() => navigate('/conversations')} className="shrink-0 rounded-md text-xs font-semibold text-blue-600 transition hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">View all</button></div>
              <div className="space-y-1">
                {conversationState.conversations.slice(0, 3).map((conversation) => (
                  <button key={conversation.id} type="button" onClick={() => openConversation(conversation.id)} className="flex min-w-0 w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600"><MessageSquareText size={15} /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-800">{conversation.title}</span><span className="mt-0.5 block truncate text-[11px] text-slate-400">{conversation.messages.at(-1)?.content || 'No messages yet'}</span></span>
                    <span className="shrink-0 text-[10px] text-slate-400">{conversation.messages.length} msg</span>
                  </button>
                ))}
                {!conversationState.loading && conversationState.conversations.length === 0 && <div className="px-2 py-4"><p className="text-sm text-slate-500">Your conversations will appear here.</p><button type="button" onClick={() => void createConversation()} className="mt-2 text-xs font-semibold text-blue-700 hover:text-blue-800">Start a conversation</button></div>}
              </div>
            </section>

            <section className="alad-dashboard-card rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-slate-950">Quick actions</h3>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {[
                  ['New task', Plus, '/tasks?create=1'], ['New note', FileText, '/notes?create=1'], ['Schedule', CalendarDays, '/calendar'], ['Open memory', Sparkles, '/memory'],
                ].map(([label, Icon, path]) => {
                  const ActionIcon = Icon as typeof Plus
                  return <button key={label as string} type="button" onClick={() => navigate(path as string)} className="flex h-16 min-w-0 flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><ActionIcon size={17} />{label as string}</button>
                })}
              </div>
            </section>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
