import { useEffect, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Menu,
  Plus,
  Search,
  X,
} from 'lucide-react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { navigationItems, recentConversations } from '../../data/navigation'
import { useUIStore } from '../../stores/uiStore'
import { getProfile } from '../../data/profile'
import { AladLogo } from '../branding/AladLogo'

interface AppShellProps {
  children: ReactNode
}

const pageTitles: Record<string, string> = {
  '/dashboard': 'Dashboard',
  '/assistant': 'AI Assistant',
  '/conversations': 'Conversations',
  '/tasks': 'Tasks',
  '/reminders': 'Reminders',
  '/notes': 'Notes',
  '/calendar': 'Calendar',
  '/files': 'Files',
  '/developer': 'Developer Tools',
  '/settings': 'Settings',
  '/memory': 'Memory',
}

export function AppShell({ children }: AppShellProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const { sidebarCollapsed, mobileMenuOpen, toggleSidebar, setMobileMenuOpen } = useUIStore()
  const [searchOpen, setSearchOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const searchResults = navigationItems.filter((item) => (item.label + ' ' + item.group).toLowerCase().includes(searchQuery.trim().toLowerCase()))
  const profile = getProfile()
  const initials = profile.name === 'Guest' ? 'G' : profile.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

  useEffect(() => setMobileMenuOpen(false), [location.pathname, setMobileMenuOpen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        setSearchOpen(true)
      }
      if (event.key === 'Escape') {
        setSearchOpen(false)
        setSearchQuery('')
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const openSearchResult = (path: string) => {
    navigate(path)
    setSearchOpen(false)
    setSearchQuery('')
  }

  const pageTitle = pageTitles[location.pathname] ?? 'Assistant'

  const sidebar = (
    <aside aria-label="Workspace navigation" className="flex h-full flex-col border-r border-slate-200/80 bg-white">
      <div className="flex h-16 items-center justify-between px-4">
        <button
          type="button"
          className="flex items-center gap-2.5 text-left"
          onClick={() => navigate('/dashboard')}
          aria-label="Go to dashboard"
        >
          {sidebarCollapsed ? <AladLogo variant="symbol" size={36} /> : <AladLogo variant="full" size={38} />}
        </button>
        <button
          type="button"
          onClick={toggleSidebar}
          className="hidden h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700 lg:grid"
          aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
        </button>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 lg:hidden"
          aria-label="Close navigation"
        >
          <X size={18} />
        </button>
      </div>

      <div className="px-3 pt-2">
        <button
          type="button"
          onClick={() => navigate('/assistant')}
          className={`flex h-11 w-full items-center rounded-xl bg-blue-600 text-sm font-semibold text-white shadow-sm shadow-blue-100 transition hover:bg-blue-700 focus-visible:outline-offset-2 ${sidebarCollapsed ? 'justify-center px-0' : 'gap-2 px-3'}`}
          aria-label={sidebarCollapsed ? 'New conversation' : undefined}
          title={sidebarCollapsed ? 'New conversation' : undefined}
        >
          <Plus size={18} />
          {!sidebarCollapsed && <span>New conversation</span>}
        </button>
      </div>

      <nav className="mt-5 flex-1 space-y-1 overflow-y-auto px-3" aria-label="Primary navigation">
        {['Overview', 'Think', 'Organise', 'Tools', 'Account'].map((group) => (
          <div key={group} className="space-y-1">
            {!sidebarCollapsed && <p className="px-3 pb-1 pt-3 text-[9px] font-bold uppercase tracking-[0.16em] text-slate-400">{group}</p>}
            {navigationItems.filter((item) => item.group === group).map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.path}
                  to={item.path}
                  end={item.path === '/dashboard'}
                  className={({ isActive }) =>
                    `relative flex h-10 items-center rounded-xl text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${
                      sidebarCollapsed ? 'justify-center' : 'gap-3 px-3'
                    } ${isActive ? 'bg-blue-50 text-blue-700 before:absolute before:inset-y-2 before:left-0 before:w-0.5 before:rounded-full before:bg-blue-600' : 'text-slate-600 hover:bg-slate-50 hover:text-slate-950'}`
                  }
                  title={sidebarCollapsed ? item.label : undefined}
                  aria-label={sidebarCollapsed ? item.label : undefined}
                >
                  <Icon size={18} strokeWidth={1.8} className="shrink-0" />
                  {!sidebarCollapsed && <span>{item.label}</span>}
                </NavLink>
              )
            })}
          </div>
        ))}

        {!sidebarCollapsed && (
          <div className="pt-5">
            <p className="px-3 text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Recent</p>
            <div className="mt-2 space-y-0.5">
              {recentConversations.map((conversation) => (
                <button
                  key={conversation.title}
                  type="button"
                  onClick={() => navigate(conversation.path)}
                  className="flex h-9 w-full items-center truncate rounded-lg px-3 text-left text-xs text-slate-500 transition hover:bg-slate-50 hover:text-slate-800"
                >
                  <span className="truncate">{conversation.title}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </nav>

      {!sidebarCollapsed && (
        <div className="m-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
          <p className="text-xs font-semibold text-slate-800">Weekly activity</p>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200">
            <div className="h-full w-[68%] rounded-full bg-gradient-to-r from-blue-600 to-cyan-400" />
          </div>
          <p className="mt-2 text-[11px] text-slate-500">68% of your goal</p>
        </div>
      )}
    </aside>
  )

  return (
    <div className="min-h-screen bg-[#f7f9fc] text-slate-900">
      <div className={`fixed inset-y-0 left-0 z-40 hidden transition-all duration-200 lg:block ${sidebarCollapsed ? 'w-[72px]' : 'w-[232px]'}`}>
        {sidebar}
      </div>

      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            <motion.button
              type="button"
              aria-label="Close navigation overlay"
              className="fixed inset-0 z-40 bg-slate-950/25 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileMenuOpen(false)}
            />
            <motion.div
              className="fixed inset-y-0 left-0 z-50 w-[min(86vw,300px)] shadow-2xl lg:hidden"
              role="region"
              aria-label="Mobile navigation panel"
              initial={{ x: -300 }}
              animate={{ x: 0 }}
              exit={{ x: -300 }}
              transition={{ duration: 0.2, ease: 'easeOut' }}
            >
              {sidebar}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <div className={`min-h-screen transition-[margin] duration-200 ${sidebarCollapsed ? 'lg:ml-[72px]' : 'lg:ml-[232px]'}`}>
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-offset-2 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu size={19} />
            </button>
            <h1 className="text-[17px] font-bold tracking-tight text-slate-950">{pageTitle}</h1>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative hidden sm:block">
              {searchOpen ? (
                <div className="flex h-9 w-64 items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3">
                  <Search size={15} className="text-slate-400" />
                  <input
                    autoFocus
                    value={searchQuery}
                    onChange={(event) => setSearchQuery(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') {
                        setSearchOpen(false)
                        setSearchQuery('')
                      }
                      if (event.key === 'Enter' && searchResults[0]) openSearchResult(searchResults[0].path)
                    }}
                    aria-label="Search workspace pages"
                    placeholder="Search pages and tools"
                    className="min-w-0 flex-1 bg-transparent text-sm outline-none placeholder:text-slate-400"
                  />
                  {searchQuery && (
                    <button type="button" onClick={() => setSearchQuery('')} aria-label="Clear search" className="text-slate-400">
                      <X size={14} />
                    </button>
                  )}
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setSearchOpen(true)}
                  className="flex h-9 w-48 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-left text-sm text-slate-400 hover:border-slate-300"
                >
                  <Search size={15} />
                  <span>Search workspace</span>
                  <span className="ml-auto rounded border border-slate-200 px-1.5 py-0.5 text-[10px]">Ctrl K</span>
                </button>
              )}
              {searchOpen && searchQuery.trim() && (
                <div className="absolute right-0 top-11 z-50 w-64 overflow-hidden rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl" role="list" aria-label="Workspace search results">
                  {searchResults.length ? searchResults.map((item) => {
                    const Icon = item.icon
                    return (
                      <button key={item.path} type="button" role="listitem" onClick={() => openSearchResult(item.path)} className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-xs text-slate-700 transition hover:bg-blue-50 hover:text-blue-700">
                        <Icon size={15} className="shrink-0 text-slate-400" />
                        <span className="flex-1">{item.label}</span>
                        <span className="text-[10px] text-slate-400">{item.group}</span>
                      </button>
                    )
                  }) : <p className="px-3 py-2 text-xs text-slate-500">No matching workspace pages.</p>}
                </div>
              )}
            </div>

            <button
              type="button"
              className="relative grid h-9 w-9 place-items-center rounded-xl border border-slate-200 text-slate-500 hover:bg-slate-50"
              aria-label="Notifications"
              onClick={() => navigate('/reminders')}
            >
              <Bell size={17} />
              <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-blue-600 ring-2 ring-white" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="flex h-9 items-center gap-2 rounded-xl px-1.5 hover:bg-slate-50"
              aria-label="Open profile settings"
            >
              <span className="grid h-7 w-7 place-items-center rounded-full bg-slate-900 text-[10px] font-bold text-white">{initials}</span>
              <span className="hidden text-left md:block">
                <span className="block text-xs font-semibold text-slate-800">{profile.name}</span>
                <span className="block text-[10px] text-slate-400">Personal workspace</span>
              </span>
            </button>
          </div>
        </header>

        <main className="min-h-[calc(100vh-64px)]">{children}</main>
      </div>
    </div>
  )
}
