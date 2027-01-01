import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ChevronDown,
  ArrowUpRight,
  Send,
  CalendarDays,
  Code2,
  Copy,
  FileText,
  ListChecks,
  Plus,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react'
import { conversationManager, type ConversationManagerState } from '../services/conversationManager'
import { isChatMessage } from '../types/conversation'

const toolRoutes: Record<string, { label: string; route: '/tasks' | '/reminders' | '/notes' | '/memory' }> = {
  create_task: { label: 'View Tasks', route: '/tasks' },
  create_reminder: { label: 'View Reminders', route: '/reminders' },
  create_note: { label: 'View Notes', route: '/notes' },
  create_memory: { label: 'View Memory', route: '/memory' },
}

function displayText(value: unknown) {
  return typeof value === 'string' ? value : ''
}

function formatMessageTimestamp(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''

  const now = new Date()
  const isToday = date.getFullYear() === now.getFullYear()
    && date.getMonth() === now.getMonth()
    && date.getDate() === now.getDate()

  if (isToday) {
    return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' }).format(date)
  }

  const dateOptions: Intl.DateTimeFormatOptions = date.getFullYear() === now.getFullYear()
    ? { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }
    : { month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }
  return new Intl.DateTimeFormat(undefined, dateOptions).format(date)
}

function describeMessageTimestamp(value: string) {
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? 'Time unavailable'
    : new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

function inlineAssistantText(value: unknown) {
  const text = displayText(value)
  const parts = text.split(/(`[^`]+`|\*\*[^*]+\*\*)/g)
  return parts.map((part, index) => {
    if (part.startsWith('`') && part.endsWith('`')) {
      return <code key={index} className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[0.85em] text-slate-800">{part.slice(1, -1)}</code>
    }
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={index}>{part.slice(2, -2)}</strong>
    }
    return <span key={index}>{part}</span>
  })
}

const starterPrompts = [
  { title: 'Plan my week', description: 'Set priorities and protect focus time.', prompt: 'Create a focused weekly plan', icon: CalendarDays },
  { title: 'Review priorities', description: 'Sort urgent work from important work.', prompt: 'Review my project priorities', icon: ListChecks },
  { title: 'Draft a project brief', description: 'Turn rough notes into a clear brief.', prompt: 'Draft a clear project brief', icon: FileText },
  { title: 'Explain some code', description: 'Understand a snippet step by step.', prompt: 'Explain a piece of code', icon: Code2 },
]

export function AssistantContent({ content }: { content: unknown }) {
  const blocks = displayText(content).split(/```([\w]*)\n?/)

  return (
    <>
      {blocks.map((block, index) => {
        if (index % 2 === 1) return null

        const isCode = index > 0 && blocks[index - 1] && index % 2 === 0
        if (isCode) {
          return (
            <pre key={index} data-technical="true" className="my-3 overflow-x-auto rounded-xl bg-slate-950 p-4 text-[12px] leading-5 text-slate-100">
              <code>{block.trim()}</code>
            </pre>
          )
        }

        return block.split('\n').map((line, lineIndex) => {
          if (!line) return <br key={`${index}-${lineIndex}`} />
          if (line.startsWith('# ')) return <h3 key={`${index}-${lineIndex}`} className="mb-2 mt-3 text-base font-bold">{line.slice(2)}</h3>
          if (line.startsWith('- ')) return <div key={`${index}-${lineIndex}`} className="mb-1 flex gap-2"><span>•</span><span>{inlineAssistantText(line.slice(2))}</span></div>
          if (/^\d+\. /.test(line)) return <div key={`${index}-${lineIndex}`} className="mb-1 flex gap-2"><span>{line.match(/^\d+\./)?.[0]}</span><span>{inlineAssistantText(line.replace(/^\d+\. /, ''))}</span></div>
          return <div key={`${index}-${lineIndex}`} className="mb-1">{inlineAssistantText(line)}</div>
        })
      })}
    </>
  )
}

export function Assistant() {
  const navigate = useNavigate()
  const [managerState, setManagerState] = useState<ConversationManagerState>(conversationManager.getSnapshot())
  const [draft, setDraft] = useState('')
  const [search, setSearch] = useState('')
  const [composerMenuOpen, setComposerMenuOpen] = useState(false)
  const [mobileHistoryOpen, setMobileHistoryOpen] = useState(false)
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameError, setRenameError] = useState<string | null>(null)
  const [renamePending, setRenamePending] = useState(false)
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)
  const composerRef = useRef<HTMLTextAreaElement>(null)
  const dialogRef = useRef<HTMLDivElement>(null)
  const dialogTriggerRef = useRef<HTMLButtonElement | null>(null)
  const renameInputRef = useRef<HTMLInputElement>(null)
  const deleteCancelRef = useRef<HTMLButtonElement>(null)
  const mobileHistoryPanelRef = useRef<HTMLElement>(null)
  const mobileHistoryTriggerRef = useRef<HTMLButtonElement>(null)
  const mobileHistoryCloseRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    const unsubscribe = conversationManager.subscribe(setManagerState)
    void conversationManager.load()
    return () => {
      unsubscribe()
    }
  }, [])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [managerState.activeId, managerState.conversations])

  useEffect(() => {
    if (!draft && composerRef.current) {
      composerRef.current.style.height = 'auto'
      composerRef.current.style.overflowY = 'hidden'
    }
  }, [draft])

  useEffect(() => {
    if (!composerMenuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setComposerMenuOpen(false)
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [composerMenuOpen])

  useEffect(() => {
    if (!mobileHistoryOpen) {
      mobileHistoryTriggerRef.current?.focus()
      return
    }
    mobileHistoryCloseRef.current?.focus()
    const onHistoryKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setMobileHistoryOpen(false)
        return
      }
      if (event.key !== 'Tab') return
      const focusable = mobileHistoryPanelRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onHistoryKeyDown)
    return () => window.removeEventListener('keydown', onHistoryKeyDown)
  }, [mobileHistoryOpen])

  useEffect(() => {
    if (renameId) {
      renameInputRef.current?.focus()
      return
    }
    if (deleteId) {
      deleteCancelRef.current?.focus()
      return
    }
    dialogTriggerRef.current?.focus()
    dialogTriggerRef.current = null
  }, [renameId, deleteId])

  useEffect(() => {
    if (!renameId && !deleteId) return
    const onDialogKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (renamePending || deletePending) return
        if (renameId) {
          setRenameId(null)
          setRenameError(null)
        } else {
          setDeleteId(null)
          setDeleteError(null)
        }
        return
      }
      if (event.key !== 'Tab') return
      const focusable = dialogRef.current?.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled])')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onDialogKeyDown)
    return () => window.removeEventListener('keydown', onDialogKeyDown)
  }, [renameId, deleteId, renamePending, deletePending])

  const active = managerState.conversations.find((conversation) => conversation.id === managerState.activeId) ?? null
  const activeMessages = Array.isArray(active?.messages) ? active.messages.filter((message) => isChatMessage(message)) : []
  const activeInteraction = active ? managerState.interactionByConversation[active.id] ?? 'idle' : 'idle'
  const activeError = active ? managerState.errorByConversation[active.id] : null
  const isGenerating = activeInteraction === 'preparing' || activeInteraction === 'streaming'
  const latestRegenerableMessageId = [...activeMessages].reverse().find((message) =>
    message.role === 'assistant' && (message.status === 'complete' || message.status === 'error'),
  )?.id

  const filteredConversations = managerState.conversations.filter((conversation) =>
    conversation.title.toLowerCase().includes(search.toLowerCase()),
  )

  const startNewConversation = async () => {
    await conversationManager.create()
    setMobileHistoryOpen(false)
    setSearch('')
  }

  const sendMessage = async () => {
    if (!active || !draft.trim() || isGenerating) return
    const text = draft
    const succeeded = await conversationManager.send(active.id, text)
    if (succeeded) {
      setDraft('')
      setComposerMenuOpen(false)
    }
  }

  const chooseStarterPrompt = (prompt: string) => {
    setDraft(prompt)
    setComposerMenuOpen(false)
    composerRef.current?.focus()
  }

  const regenerate = async () => {
    if (!active) return
    await conversationManager.retry(active.id)
  }

  const beginRename = (id: string, title: string, trigger: HTMLButtonElement) => {
    dialogTriggerRef.current = trigger
    setRenameId(id)
    setRenameValue(title)
    setRenameError(null)
  }

  const confirmRename = async () => {
    if (!renameId) return
    setRenamePending(true)
    try {
      const renamed = await conversationManager.rename(renameId, renameValue)
      if (renamed) {
        setRenameId(null)
        setRenameError(null)
      } else {
        setRenameError('The conversation could not be renamed. Your changes are still available.')
      }
    } catch (error) {
      setRenameError(error instanceof Error ? error.message : 'The conversation could not be renamed.')
    } finally {
      setRenamePending(false)
    }
  }

  const confirmDelete = async () => {
    if (!deleteId) return
    setDeletePending(true)
    try {
      const deleted = await conversationManager.delete(deleteId)
      if (deleted) {
        setDeleteId(null)
        setDeleteError(null)
      } else {
        setDeleteError('The conversation could not be deleted. It is still available.')
      }
    } finally {
      setDeletePending(false)
    }
  }

  return (
    <div className="alad-assistant relative flex h-[calc(100vh-64px)] overflow-hidden bg-white">
      {mobileHistoryOpen && (
        <button type="button" aria-label="Close conversation history" onClick={() => setMobileHistoryOpen(false)} className="fixed inset-x-0 bottom-0 top-16 z-40 bg-slate-950/30 md:hidden" />
      )}
      <aside
        ref={mobileHistoryPanelRef}
        aria-label="Conversation history"
        role={mobileHistoryOpen ? 'dialog' : undefined}
        aria-modal={mobileHistoryOpen || undefined}
        className={`alad-chat-history ${mobileHistoryOpen ? 'fixed bottom-0 left-0 top-16 z-50 flex w-[min(86vw,320px)] shadow-2xl' : 'hidden'} shrink-0 flex-col border-r border-slate-200 bg-slate-50/95 md:relative md:inset-auto md:z-auto md:flex md:w-[244px] md:shadow-none`}
      >
        <div className="p-3">
          <div className="mb-2 flex items-center justify-between px-1 md:hidden">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">History</span>
            <button ref={mobileHistoryCloseRef} type="button" onClick={() => setMobileHistoryOpen(false)} aria-label="Close conversation history" className="grid h-8 w-8 place-items-center rounded-lg text-slate-500 transition hover:bg-slate-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"><X size={16} /></button>
          </div>
          <button
            type="button"
            onClick={() => void startNewConversation()}
            className="flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-white text-sm font-semibold text-slate-700 shadow-sm ring-1 ring-slate-200 transition hover:bg-blue-50/60 hover:text-blue-700 hover:ring-blue-200 focus-visible:outline-offset-2"
          >
            <Plus size={16} /> New chat
          </button>
          <div className="alad-chat-history-search mt-3 flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 text-slate-400 transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
            <Search size={14} />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search conversations"
              aria-label="Search conversations"
              className="alad-chat-history-search-input min-w-0 flex-1 bg-transparent text-xs outline-none placeholder:text-slate-400"
            />
          </div>
        </div>

        <div className="flex-1 space-y-1 overflow-y-auto px-3 pb-3">
          {filteredConversations.length === 0 ? (
            <p className="px-3 py-5 text-center text-xs leading-5 text-slate-400">{search.trim() ? 'No conversations match your search.' : 'No conversations yet. Start a new chat.'}</p>
          ) : filteredConversations.map((conversation) => (
            <div
              key={conversation.id}
              className={`group flex items-center rounded-xl ${managerState.activeId === conversation.id ? 'bg-white shadow-sm ring-1 ring-slate-200' : 'hover:bg-white/70'}`}
            >
              <button
                type="button"
                onClick={() => { conversationManager.open(conversation.id); setMobileHistoryOpen(false) }}
                className="min-w-0 flex-1 rounded-lg px-3 py-2.5 text-left focus-visible:outline-offset-2"
                aria-current={managerState.activeId === conversation.id ? 'page' : undefined}
              >
                <span className="block truncate text-sm font-semibold text-slate-700">{conversation.title}</span>
                <span className="mt-1 block text-xs text-slate-400">
                  {conversation.messages.length === 0 ? 'Empty conversation' : `${conversation.messages.length} messages`}
                </span>
              </button>
              <button
                type="button"
                onClick={(event) => beginRename(conversation.id, conversation.title, event.currentTarget)}
                className="mr-1 grid h-8 w-8 place-items-center rounded-lg text-slate-400 opacity-0 transition hover:bg-slate-100 hover:text-blue-600 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-300"
                aria-label={`Rename ${conversation.title}`}
              >
                <ChevronDown size={13} />
              </button>
              {managerState.conversations.length > 1 && (
                <button
                  type="button"
                  onClick={(event) => { dialogTriggerRef.current = event.currentTarget; setDeleteError(null); setDeleteId(conversation.id) }}
                  className="mr-2 grid h-8 w-8 place-items-center rounded-lg text-slate-400 opacity-0 transition hover:bg-slate-100 hover:text-red-500 group-hover:opacity-100 focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-300"
                  aria-label={`Delete ${conversation.title}`}
                >
                  <Trash2 size={13} />
                </button>
              )}
            </div>
          ))}
        </div>
      </aside>

      <section className="alad-chat-stage flex min-h-0 min-w-0 flex-1 flex-col">
        <header className="alad-chat-topbar flex h-16 shrink-0 items-center justify-between gap-3 border-b border-slate-200 bg-white px-3 sm:px-6">
          <div className="flex min-w-0 items-center gap-2.5">
            <button type="button" ref={mobileHistoryTriggerRef} onClick={() => setMobileHistoryOpen(true)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-slate-200 bg-white text-slate-600 shadow-sm transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 md:hidden" aria-label="Open chat history"><PanelLeftOpen size={18} /></button>
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-blue-100 bg-blue-50 text-blue-700"><Sparkles size={17} /></span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-slate-900">ALAD Intelligence</p>
              <p className="truncate text-[10px] font-medium text-slate-400">Private conversation</p>
            </div>
          </div>
          <span className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-800"><span className="h-1.5 w-1.5 rounded-full bg-amber-500" />Local demo</span>
        </header>

        {!active ? (
          <div className="grid flex-1 place-items-center px-5"><button type="button" onClick={() => void conversationManager.create()} className="flex h-11 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"><Plus size={16} /> Start a conversation</button></div>
        ) : activeMessages.length === 0 ? (
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-5 py-5">
            <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="my-auto mx-auto w-full max-w-xl text-center">
              <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl border border-blue-100 bg-blue-50 text-blue-700"><Sparkles size={21} /></span>
              <p className="mt-4 text-xs font-bold uppercase tracking-[0.16em] text-blue-600">ALAD Intelligence</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-slate-950">What are we working through?</h2>
              <p className="mt-2 text-sm text-slate-500">Start with a direction, then shape it into a useful answer.</p>
              <div className="mt-7 grid gap-2 text-left sm:grid-cols-2">
                {starterPrompts.map(({ title, description, prompt, icon: Icon }) => (
                  <button key={title} type="button" onClick={() => { setDraft(prompt); composerRef.current?.focus() }} className="group flex min-h-16 items-center gap-3 rounded-xl border border-slate-200 bg-white p-3 text-left transition hover:border-blue-200 hover:bg-blue-50/40 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 sm:min-h-20 sm:p-3.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-50 text-slate-500 transition group-hover:bg-white group-hover:text-blue-700 sm:h-10 sm:w-10"><Icon size={17} /></span>
                    <span className="min-w-0 flex-1"><span className="block text-sm font-semibold text-slate-700">{title}</span><span className="mt-1 block text-xs leading-4 text-slate-400">{description}</span></span>
                    <ArrowUpRight size={15} className="shrink-0 text-slate-300 transition group-hover:text-blue-600" />
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="mx-auto max-w-3xl space-y-6">
              <AnimatePresence initial={false}>
                {activeMessages.map((message) => (
                  <motion.div key={message.id} initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                    <div className={`group max-w-[88%] ${message.role === 'user' ? '' : 'w-full'}`}>
                      {message.role === 'assistant' && (
                        <p className="mb-2 flex items-center gap-2 text-[11px] font-semibold text-slate-500">
                          <Sparkles size={13} className="text-blue-600" /> ALAD
                          <time dateTime={message.timestamp} title={describeMessageTimestamp(message.timestamp)} className="font-normal text-slate-400">· {formatMessageTimestamp(message.timestamp)}</time>
                        </p>
                      )}
                      <div className={`text-sm leading-6 ${message.role === 'user' ? 'rounded-2xl rounded-br-md bg-slate-900 px-4 py-3 text-white' : message.status === 'error' ? 'rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-red-700' : 'text-slate-700'}`}>
                        {message.role === 'assistant' ? <AssistantContent content={message.content} /> : <span className="whitespace-pre-wrap">{message.content}</span>}
                        {message.status === 'streaming' && message.role === 'assistant' && <span className="ml-1 inline-block h-4 w-1 animate-pulse rounded-full bg-blue-600 align-middle" />}
                      </div>
                      {message.role === 'assistant' && message.status === 'complete' && message.tools && message.tools.length > 0 && (
                        <div className="mt-2 flex flex-wrap gap-2">
                          {message.tools
                            .filter((tool) => tool.status === 'complete' && toolRoutes[tool.name])
                            .map((tool) => {
                              const target = toolRoutes[tool.name]
                              return (
                                <button
                                  key={tool.id}
                                  type="button"
                                  onClick={() => navigate(target.route)}
                                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-3 text-xs font-semibold text-blue-700 transition hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"
                                >
                                  {target.label}
                                  <ArrowUpRight size={13} />
                                </button>
                              )
                            })}
                        </div>
                      )}
                      {message.role === 'user' && <p className="mt-1.5 text-right text-[10px] text-slate-400"><time dateTime={message.timestamp} title={describeMessageTimestamp(message.timestamp)}>{formatMessageTimestamp(message.timestamp)}</time></p>}
                      {message.role === 'assistant' && message.id === latestRegenerableMessageId && message.status === 'complete' && message.content && (
                        <div className="mt-2 flex items-center gap-1 text-slate-400">
                          <button type="button" onClick={() => void navigator.clipboard?.writeText(message.content)} className="grid h-8 w-8 place-items-center rounded-lg transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label="Copy response"><Copy size={13} /></button>
                          <button type="button" onClick={() => void regenerate()} className="grid h-8 w-8 place-items-center rounded-lg transition hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label="Regenerate response"><RefreshCw size={13} /></button>
                        </div>
                      )}
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {activeInteraction === 'failed' && activeError && (
                <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  <p>{activeError}</p>
                  <button type="button" onClick={() => void regenerate()} className="mt-2 flex h-9 items-center gap-2 rounded-lg bg-white px-3 text-xs font-semibold text-red-700 ring-1 ring-red-200 transition hover:bg-red-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100"><RefreshCw size={13} /> Retry</button>
                </div>
              )}

              {activeInteraction === 'cancelled' && (
                <p className="text-xs text-slate-400">Response cancelled.</p>
              )}
              <div ref={bottomRef} />
            </div>
          </div>
        )}

        <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
          {activeInteraction === 'preparing' ? 'Preparing response.' : activeInteraction === 'streaming' ? 'ALAD is responding.' : activeInteraction === 'completed' ? 'Response complete.' : activeInteraction === 'failed' ? 'Response failed.' : activeInteraction === 'cancelled' ? 'Response cancelled.' : ''}
        </p>
        <div className="alad-chat-composer shrink-0 px-4 pb-4 sm:px-6">
          <div className={`alad-chat-composer-surface relative mx-auto max-w-3xl rounded-[1.4rem] border border-slate-200 bg-white p-2.5 shadow-[0_8px_30px_rgba(15,23,42,0.07)] transition focus-within:border-blue-300 focus-within:shadow-[0_8px_34px_rgba(37,99,235,0.12)] sm:p-3 ${isGenerating ? "is-generating" : ""}`} aria-busy={isGenerating} data-generation-state={isGenerating ? "active" : "idle"}>
            {composerMenuOpen && (
              <div id="composer-prompt-menu" role="group" aria-label="Starter prompts" className="absolute bottom-[calc(100%+0.6rem)] left-0 z-30 w-[min(22rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-slate-200 bg-white p-2 shadow-xl">
                <p className="px-2.5 py-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400">Start with a prompt</p>
                {starterPrompts.map(({ title, prompt, icon: Icon }) => (
                  <button key={title} type="button" onClick={() => chooseStarterPrompt(prompt)} className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2.5 py-2 text-left text-xs font-medium text-slate-700 transition hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-200">
                    <Icon size={15} className="shrink-0 text-slate-400" />
                    <span className="min-w-0 flex-1 truncate">{title}</span>
                    <ArrowUpRight size={13} className="shrink-0 text-slate-300" />
                  </button>
                ))}
              </div>
            )}
            <textarea
              ref={composerRef}
              aria-label="Message ALAD"
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value)
                event.currentTarget.style.height = 'auto'
                event.currentTarget.style.height = `${Math.min(event.currentTarget.scrollHeight, 160)}px`
                event.currentTarget.style.overflowY = event.currentTarget.scrollHeight > 160 ? 'auto' : 'hidden'
              }}
              onKeyDown={(event) => {
                if (
                  event.key === 'Enter'
                  && !event.shiftKey
                  && event.nativeEvent.isComposing !== true
                ) {
                  event.preventDefault()
                  void sendMessage()
                }
              }}
              rows={1}
              placeholder="Message ALAD…"
              className="max-h-40 w-full resize-none border-0 bg-transparent px-3 py-2.5 text-base leading-6 outline-none placeholder:text-slate-400"
              disabled={!active || isGenerating}
            />
            <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 px-1 pt-2">
              <button type="button" onClick={() => setComposerMenuOpen((open) => !open)} aria-label="Insert a starter prompt" aria-expanded={composerMenuOpen} aria-controls="composer-prompt-menu" title="Insert a starter prompt" className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${composerMenuOpen ? 'border-blue-200 bg-blue-50 text-blue-700' : 'border-slate-200 bg-white text-slate-600 hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700'}`}>
                <Plus size={19} className={`transition-transform ${composerMenuOpen ? 'rotate-45' : ''}`} />
              </button>
              <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-[11px] font-medium text-slate-500" title="Responses are generated locally. Attachments and voice are not available.">
                <Sparkles size={12} className="shrink-0 text-blue-600" />
                <span className="truncate">Text-only demo</span>
              </span>
              <span className="hidden items-center gap-1 text-[10px] text-slate-400 md:inline-flex">
                  <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-medium text-slate-500">Enter</kbd>
                  <span>to send</span>
                  <span className="px-0.5">·</span>
                  <kbd className="rounded border border-slate-200 bg-slate-50 px-1 py-0.5 font-medium text-slate-500">Shift + Enter</kbd>
                  <span>for a new line</span>
              </span>
              {isGenerating ? (
                <button type="button" onClick={() => active && void conversationManager.cancel(active.id)} className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-rose-600 text-white shadow-sm shadow-rose-200 transition hover:bg-rose-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-rose-100" aria-label="Stop response" title="Stop response"><Square size={14} fill="currentColor" /></button>
              ) : (
                <button type="button" onClick={() => void sendMessage()} disabled={!active || !draft.trim()} className={`alad-send-button grid h-11 w-11 shrink-0 place-items-center rounded-full bg-blue-600 text-white shadow-sm shadow-blue-200 transition hover:-translate-y-0.5 hover:bg-blue-700 hover:shadow-md focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:translate-y-0 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400 disabled:shadow-none ${draft.trim() ? 'has-draft' : ''}`} aria-label="Send message" title={draft.trim() ? 'Send message' : 'Write a message to send'}><Send size={19} strokeWidth={2} className="alad-send-icon" /></button>
              )}
            </div>
          </div>
          <p className="mt-2 text-center text-xs text-slate-400">Mock AI demonstration · responses are generated locally</p>
        </div>
      </section>

      {renameId && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/25 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="assistant-rename-title" aria-describedby="assistant-rename-description">
          <div ref={dialogRef} className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 id="assistant-rename-title" className="text-base font-bold text-slate-950">Rename conversation</h2>
            <p id="assistant-rename-description" className="mt-1 text-xs text-slate-500">Choose a short title that makes this conversation easy to find.</p>
            <label className="sr-only" htmlFor="assistant-rename-input">Conversation title</label>
            <input ref={renameInputRef} id="assistant-rename-input" value={renameValue} onChange={(event) => setRenameValue(event.target.value)} className="mt-4 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus-visible:ring-4 focus-visible:ring-blue-100" />
            {renameError && <p role="alert" className="mt-2 text-sm text-red-600">{renameError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={renamePending} onClick={() => { setRenameId(null); setRenameError(null) }} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">Cancel</button>
              <button type="button" disabled={renamePending} onClick={() => void confirmRename()} className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">{renamePending ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {deleteId && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/25 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="assistant-delete-title" aria-describedby="assistant-delete-description">
          <div ref={dialogRef} className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 id="assistant-delete-title" className="text-base font-bold text-slate-950">Delete conversation?</h2>
            <p id="assistant-delete-description" className="mt-2 text-sm text-slate-500">This removes the conversation and its messages from this browser.</p>
            {deleteError && <p role="alert" className="mt-2 text-sm text-red-600">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button ref={deleteCancelRef} type="button" disabled={deletePending} onClick={() => { setDeleteId(null); setDeleteError(null) }} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">Cancel</button>
              <button type="button" disabled={deletePending} onClick={() => void confirmDelete()} className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100 disabled:opacity-50">{deletePending ? 'Deleting…' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
