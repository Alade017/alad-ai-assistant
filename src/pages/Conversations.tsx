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
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-slate-950">Conversations</h2>
          <p className="mt-1 text-sm text-slate-500">Manage your recent assistant conversations.</p>
        </div>
        <button type="button" onClick={() => void createConversation()} className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"><Plus size={16} /> New conversation</button>
      </div>

      <div className="mb-4 flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3"><Search size={15} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search conversations" className="min-w-0 flex-1 bg-transparent text-sm outline-none" /></div>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {visible.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">No conversations found.</div>
        ) : visible.map((item) => {
          const preview = item.messages.at(-1)?.content || 'No messages yet'
          return (
            <div key={item.id} className="group flex items-center gap-3 border-b border-slate-100 px-4 py-4 last:border-0">
              <button type="button" onClick={() => openConversation(item.id)} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-blue-50 text-blue-600" aria-label={`Open ${item.title}`}><MessageSquareText size={17} /></button>
              <button type="button" onClick={() => openConversation(item.id)} className="min-w-0 flex-1 text-left">
                <p className="truncate text-sm font-semibold text-slate-800">{item.title}</p>
                <p className="mt-1 truncate text-xs text-slate-400">{preview}</p>
              </button>
              <span className="hidden text-xs text-slate-400 sm:block">{item.updatedAt}</span>
              <button type="button" onClick={() => { setRenameId(item.id); setRenameValue(item.title); setRenameError(null) }} className="h-8 rounded-lg px-2 text-xs font-semibold text-slate-500 hover:bg-slate-100">Rename</button>
              <button type="button" onClick={() => { setDeleteError(null); setDeleteId(item.id) }} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label="Delete conversation"><Trash2 size={15} /></button>
            </div>
          )
        })}
      </section>

      {renameId && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/25 p-4" role="dialog" aria-modal="true" aria-label="Rename conversation">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-bold text-slate-950">Rename conversation</h2>
            <input value={renameValue} onChange={(event) => setRenameValue(event.target.value)} className="mt-4 h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-blue-300" />
            {renameError && <p role="alert" className="mt-2 text-sm text-red-600">{renameError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={renamePending} onClick={() => { setRenameId(null); setRenameError(null) }} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 disabled:opacity-50">Cancel</button>
              <button type="button" disabled={renamePending} onClick={() => void renameConversation()} className="h-9 rounded-lg bg-blue-600 px-3 text-xs font-semibold text-white disabled:opacity-50">{renamePending ? 'Saving…' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {deleteId && (
        <div className="fixed inset-0 z-[60] grid place-items-center bg-slate-950/25 p-4" role="dialog" aria-modal="true" aria-label="Delete conversation">
          <div className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-xl">
            <h2 className="text-base font-bold text-slate-950">Delete conversation?</h2>
            <p className="mt-2 text-sm text-slate-500">This removes the conversation and its messages from this browser.</p>
            {deleteError && <p role="alert" className="mt-2 text-sm text-red-600">{deleteError}</p>}
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={deletePending} onClick={() => { setDeleteId(null); setDeleteError(null) }} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 disabled:opacity-50">Cancel</button>
              <button type="button" disabled={deletePending} onClick={() => void deleteConversation()} className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white disabled:opacity-50">{deletePending ? 'Deleting…' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
