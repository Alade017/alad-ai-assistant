import { useEffect, useMemo, useState } from 'react'
import { MessageSquareText, Plus, Search, Trash2 } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { conversationManager, type ConversationManagerState } from '../services/conversationManager'

export function Conversations() {
  const navigate = useNavigate()
  const [managerState, setManagerState] = useState<ConversationManagerState>(conversationManager.getSnapshot())
  const [search, setSearch] = useState('')
  const [deleteId, setDeleteId] = useState<string | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const [renameId, setRenameId] = useState<string | null>(null)
  const [renameValue, setRenameValue] = useState('')
  const [renameError, setRenameError] = useState<string | null>(null)
  const [renamePending, setRenamePending] = useState(false)

  useEffect(() => {
    const unsubscribe = conversationManager.subscribe(setManagerState)
    void conversationManager.load()
    return () => {
      unsubscribe()
    }
  }, [])

  const visible = useMemo(() => managerState.conversations.filter((item) => {
    const preview = item.messages.at(-1)?.content ?? 'Empty conversation'
    return `${item.title} ${preview}`.toLowerCase().includes(search.toLowerCase())
  }), [managerState.conversations, search])

  const openConversation = (id: string) => {
    conversationManager.open(id)
    navigate('/assistant')
  }

  const createConversation = async () => {
    const conversation = await conversationManager.create()
    if (conversation) navigate('/assistant')
  }

  const renameConversation = async () => {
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

  const deleteConversation = async () => {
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
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">Your workspace</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Conversations</h2>
          <p className="mt-1 text-sm text-slate-500">Find, revisit, and manage your assistant conversations.</p>
        </div>
        <button type="button" onClick={() => void createConversation()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm shadow-blue-100 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><Plus size={16} /> New conversation</button>
      </header>

      <div className="mb-4 flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50"><Search size={16} className="shrink-0 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" aria-label="Search conversations" className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400" /></div>

      <section aria-label="Conversation history" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-100/70">
        {visible.length === 0 ? (
          <div className="grid min-h-56 place-items-center px-6 py-12 text-center"><div><span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-blue-50 text-blue-600"><MessageSquareText size={18} /></span><h3 className="mt-3 text-sm font-semibold text-slate-800">{managerState.conversations.length === 0 ? "No conversations yet" : "No matching conversations"}</h3><p className="mt-1 text-sm text-slate-500">{managerState.conversations.length === 0 ? "Start a conversation with ALAD to see it here." : "Try another search term."}</p></div></div>
        ) : visible.map((item) => {
          const preview = item.messages.at(-1)?.content || 'No messages yet'
          return (
            <div key={item.id} className="group flex min-w-0 items-center gap-3 border-b border-slate-100 px-4 py-4 transition-colors last:border-0 hover:bg-slate-50/70 sm:gap-4 sm:px-5">
              <button type="button" onClick={() => openConversation(item.id)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600 transition group-hover:bg-blue-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label={`Open ${item.title}`}><MessageSquareText size={17} /></button>
              <button type="button" onClick={() => openConversation(item.id)} className="min-w-0 flex-1 rounded-md text-left focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">
                <p className="truncate text-sm font-semibold text-slate-800">{item.title}</p>
                <p className="mt-1 truncate text-xs text-slate-400">{preview}</p>
              </button>
              <span className="hidden text-xs text-slate-400 sm:block">{item.updatedAt}</span>
              <button type="button" onClick={() => { setRenameId(item.id); setRenameValue(item.title); setRenameError(null) }} className="h-9 rounded-lg px-2.5 text-xs font-semibold text-slate-500 transition hover:bg-slate-100 hover:text-slate-800 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label={`Rename ${item.title}`}>Rename</button>
              <button type="button" onClick={() => { setDeleteError(null); setDeleteId(item.id) }} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100" aria-label={`Delete ${item.title}`}><Trash2 size={15} /></button>
            </div>
          )
        })}
      </section>

      {renameId && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/30 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true" aria-labelledby="rename-conversation-title">
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl shadow-slate-950/15">
            <h2 id="rename-conversation-title" className="text-base font-bold text-slate-950">Rename conversation</h2>
            <input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} aria-label="Conversation title" className="mt-4 h-11 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus-visible:ring-4 focus-visible:ring-blue-100" />
            {renameError && <p role="alert" className="mt-2 text-sm text-red-600">{renameError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={renamePending} onClick={() => { setRenameId(null); setRenameError(null) }} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">Cancel</button>
              <button type="button" disabled={renamePending} onClick={() => void renameConversation()} className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">{renamePending ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {deleteId && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/25 p-4" role="dialog" aria-modal="true" aria-labelledby="delete-conversation-title" aria-describedby="delete-conversation-description">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 id="delete-conversation-title" className="text-base font-bold text-slate-950">Delete conversation?</h2>
            <p id="delete-conversation-description" className="mt-2 text-sm text-slate-500">This removes the conversation and its messages from this browser.</p>
            {deleteError && <p role="alert" className="mt-2 text-sm text-red-600">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={deletePending} onClick={() => { setDeleteId(null); setDeleteError(null) }} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">Cancel</button>
              <button type="button" disabled={deletePending} onClick={() => void deleteConversation()} className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100 disabled:opacity-50">{deletePending ? 'Deleting…' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
