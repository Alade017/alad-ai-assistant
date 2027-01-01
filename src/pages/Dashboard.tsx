import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  Clock3,
  FileText,
  MessageSquareText,
  Phone,
  Plus,
  ReceiptText,
  Sparkles,
  Users,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { dashboardConversations, dashboardReminders, dashboardTasks } from '../data/dashboard'
import { getGreeting, getProfile } from '../data/profile'
import { AladSymbol } from '../components/branding/AladLogo'

const reminderIcons = { users: Users, phone: Phone, receipt: ReceiptText }

export function Dashboard() {
  const navigate = useNavigate()
  const [tasks, setTasks] = useState(dashboardTasks)
  const profile = getProfile()
  const greeting = getGreeting()
  const today = useMemo(() => new Intl.DateTimeFormat(undefined, { weekday: 'long', month: 'long', day: 'numeric' }).format(new Date()), [])
  const completedTasks = tasks.filter((task) => task.completed).length
  const completionPercent = tasks.length ? Math.round((completedTasks / tasks.length) * 100) : 0

  const toggleTask = (id: string) => {
    setTasks((current) => current.map((task) => task.id === id ? { ...task, completed: !task.completed } : task))
  }

  return (
    <div className="mx-auto max-w-[1440px] p-4 sm:p-6 lg:p-8">
      <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }}>
        <div className="mb-6 flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-medium text-slate-500">{today}</p>
            <h2 className="mt-1 text-[26px] font-bold tracking-tight text-slate-950 sm:text-[30px]">{greeting}{profile.name !== 'Guest' ? `, ${profile.name.split(' ')[0]}` : ''}</h2>
          </div>
          <button type="button" onClick={() => navigate('/tasks')} className="flex h-9 shrink-0 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-offset-2 sm:h-10 sm:gap-2 sm:px-3.5 sm:text-sm"
            aria-label="Add task">
            <Plus size={16} /> <span className="hidden sm:inline">Add task</span>
          </button>
        </div>

        <section className="mb-5 grid gap-4 overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-white via-white to-blue-50/70 p-5 shadow-sm md:grid-cols-[1fr_auto] md:items-center md:p-6">
          <div className="flex items-start gap-4">
            <span className="hidden h-12 w-12 shrink-0 place-items-center rounded-2xl border border-blue-100 bg-white shadow-sm sm:grid"><AladSymbol size={38} /></span>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.14em] text-blue-600">Ask ALAD</p>
              <h3 className="mt-1 text-lg font-bold text-slate-950">What would you like to accomplish?</h3>
              <button type="button" onClick={() => navigate('/assistant')} className="group mt-4 flex h-11 w-full items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 text-left text-sm text-slate-500 shadow-sm transition hover:border-blue-200 hover:bg-blue-50/50 focus-visible:outline-offset-2 md:w-[470px]">
                <MessageSquareText size={17} />
                <span>Ask about a task, plan, or document…</span>
                <ArrowRight size={16} className="ml-auto text-slate-400 transition group-hover:translate-x-0.5 group-hover:text-blue-600" />
              </button>
            </div>
          </div>
          <button type="button" onClick={() => navigate('/assistant')} className="hidden h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm shadow-blue-100 transition hover:bg-blue-700 focus-visible:outline-offset-2 md:flex">
            Open assistant <ArrowRight size={16} />
          </button>
        </section>

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1.45fr)_minmax(280px,.55fr)]">
          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between">
                <div><h3 className="font-bold text-slate-950">Today’s tasks</h3><p className="mt-0.5 text-xs text-slate-400">{tasks.length} items · {completedTasks} completed</p></div>
                <button type="button" onClick={() => navigate('/tasks')} className="rounded-md text-xs font-semibold text-blue-600 transition hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">View all</button>
              </div>
              <div className="space-y-1">
                {tasks.map((task) => (
                  <div key={task.id} className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-slate-50 focus-within:bg-slate-50">
                    <button type="button" onClick={() => toggleTask(task.id)} aria-label={`${task.completed ? 'Mark incomplete' : 'Mark complete'}: ${task.title}`} className={`grid h-5 w-5 shrink-0 place-items-center rounded-md border ${task.completed ? 'border-blue-600 bg-blue-600 text-white' : 'border-slate-300 bg-white text-transparent'}`}>
                      <Check size={13} strokeWidth={3} />
                    </button>
                    <div className="min-w-0 flex-1">
                      <p className={`truncate text-sm font-medium ${task.completed ? 'text-slate-400 line-through' : 'text-slate-800'}`}>{task.title}</p>
                      <p className="mt-0.5 text-[11px] text-slate-400">{task.category}</p>
                    </div>
                    <span className="flex items-center gap-1 text-xs text-slate-400"><Clock3 size={12} />{task.time}</span>
                  </div>
                ))}
              </div>
            </section>

            <section className="grid gap-4 sm:grid-cols-2">
              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-slate-950">Upcoming</h3>
                  <CalendarDays size={17} className="text-slate-400" />
                </div>
                <div className="mt-4 space-y-3">
                  {dashboardReminders.map((reminder) => {
                    const Icon = reminderIcons[reminder.icon as keyof typeof reminderIcons]
                    return (
                      <button key={reminder.id} type="button" onClick={() => navigate('/reminders')} className="flex w-full items-center gap-3 rounded-xl px-1.5 py-1.5 text-left transition hover:bg-slate-50 focus-visible:outline-offset-2">
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-500"><Icon size={16} /></span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-medium text-slate-800">{reminder.title}</span>
                          <span className="block text-[11px] text-slate-400">Today · {reminder.time}</span>
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between"><div><h3 className="font-bold text-slate-950">Today’s progress</h3><p className="mt-0.5 text-xs text-slate-400">Based on your planned tasks</p></div><CheckCircle2 size={17} className="text-blue-600" /></div>
                <div className="mt-5 flex items-end justify-between"><p className="text-3xl font-bold tracking-tight text-slate-950">{completionPercent}%</p><p className="pb-1 text-xs text-slate-500">{completedTasks} of {tasks.length} complete</p></div>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100" role="progressbar" aria-label="Today's task completion" aria-valuemin={0} aria-valuemax={100} aria-valuenow={completionPercent}><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-violet-500 transition-[width] duration-300" style={{ width: `${completionPercent}%` }} /></div>
                <p className="mt-3 text-xs text-slate-500">{tasks.length - completedTasks === 0 ? 'You have completed every planned task.' : `${tasks.length - completedTasks} task${tasks.length - completedTasks === 1 ? '' : 's'} left on your list.`}</p>
              </div>
            </section>
          </div>

          <div className="space-y-5">
            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-slate-950">Recent conversations</h3><button type="button" onClick={() => navigate('/conversations')} className="rounded-md text-xs font-semibold text-blue-600 transition hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">View all</button></div>
              <div className="space-y-1">
                {dashboardConversations.map((conversation) => (
                  <button key={conversation.id} type="button" onClick={() => navigate('/assistant')} className="flex w-full items-start gap-3 rounded-xl px-2 py-2.5 text-left transition hover:bg-slate-50 focus-visible:outline-offset-2">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-blue-600"><MessageSquareText size={15} /></span>
                    <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold text-slate-800">{conversation.title}</span><span className="mt-0.5 block truncate text-[11px] text-slate-400">{conversation.preview}</span></span>
                    <span className="text-[10px] text-slate-400">{conversation.time}</span>
                  </button>
                ))}
              </div>
            </section>

            <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
              <h3 className="font-bold text-slate-950">Quick actions</h3>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {[
                  ['New task', Plus, '/tasks'], ['New note', FileText, '/notes'], ['Schedule', CalendarDays, '/calendar'], ['Ask assistant', Sparkles, '/assistant'],
                ].map(([label, Icon, path]) => {
                  const ActionIcon = Icon as typeof Plus
                  return <button key={label as string} type="button" onClick={() => navigate(path as string)} className="flex h-16 flex-col items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><ActionIcon size={17} />{label as string}</button>
                })}
              </div>
            </section>
          </div>
        </div>
      </motion.div>
    </div>
  )
}
