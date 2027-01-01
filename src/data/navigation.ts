import {
  LayoutDashboard,
  Sparkles,
  MessagesSquare,
  CheckSquare2,
  BellRing,
  NotebookPen,
  CalendarDays,
  FolderClosed,
  Terminal,
  Settings,
  UserRound,
  BrainCircuit,
} from 'lucide-react'

export const navigationItems = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard, group: 'Overview' },
  { label: 'AI Assistant', path: '/assistant', icon: Sparkles, group: 'Think' },
  { label: 'Conversations', path: '/conversations', icon: MessagesSquare, group: 'Think' },
  { label: 'Tasks', path: '/tasks', icon: CheckSquare2, group: 'Organise' },
  { label: 'Reminders', path: '/reminders', icon: BellRing, group: 'Organise' },
  { label: 'Notes', path: '/notes', icon: NotebookPen, group: 'Organise' },
  { label: 'Calendar', path: '/calendar', icon: CalendarDays, group: 'Organise' },
  { label: 'Files', path: '/files', icon: FolderClosed, group: 'Organise' },
  { label: 'Developer Tools', path: '/developer', icon: Terminal, group: 'Tools' },
  { label: 'Account', path: '/account', icon: UserRound, group: 'Account' },
  { label: 'Settings', path: '/settings', icon: Settings, group: 'Account' },
  { label: 'Memory', path: '/memory', icon: BrainCircuit, group: 'Think' },
]

export const recentConversations = [
  { title: 'Quarterly planning', path: '/assistant?q=quarterly' },
  { title: 'Website launch notes', path: '/assistant?q=launch' },
  { title: 'Travel itinerary', path: '/assistant?q=travel' },
]
