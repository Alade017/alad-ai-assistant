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
  BrainCircuit,
} from 'lucide-react'

export const navigationItems = [
  { label: 'Dashboard', path: '/dashboard', icon: LayoutDashboard },
  { label: 'AI Assistant', path: '/assistant', icon: Sparkles },
  { label: 'Conversations', path: '/conversations', icon: MessagesSquare },
  { label: 'Tasks', path: '/tasks', icon: CheckSquare2 },
  { label: 'Reminders', path: '/reminders', icon: BellRing },
  { label: 'Notes', path: '/notes', icon: NotebookPen },
  { label: 'Calendar', path: '/calendar', icon: CalendarDays },
  { label: 'Files', path: '/files', icon: FolderClosed },
  { label: 'Developer Tools', path: '/developer', icon: Terminal },
  { label: 'Settings', path: '/settings', icon: Settings },
  { label: 'Memory', path: '/memory', icon: BrainCircuit },
]

export const recentConversations = [
  { title: 'Quarterly planning', path: '/assistant?q=quarterly' },
  { title: 'Website launch notes', path: '/assistant?q=launch' },
  { title: 'Travel itinerary', path: '/assistant?q=travel' },
]
