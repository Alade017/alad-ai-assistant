import { useEffect, useMemo, useState } from 'react'
import { BookOpen, BriefcaseBusiness, Check, ChevronRight, CircleAlert, Compass, Lightbulb, ListFilter, Plus, Search, ShieldCheck, Trash2, X } from 'lucide-react'
import type { Memory, MemoryCategory, MemorySource, NewMemory } from '../types/domain'
import { MEMORY_CATEGORIES, isMemoryCategory } from '../types/domain'
import { services } from '../services/serviceRegistry'

const categoryIcons = {
  'Personal preferences': Compass,
  'Professional information': BriefcaseBusiness,
  Projects: BookOpen,
  'Important instructions': ShieldCheck,
  'Frequently used information': ListFilter,
  'General knowledge': Lightbulb,
} satisfies Record<MemoryCategory, typeof Compass>

const emptyDraft = (): NewMemory => ({
  title: '',
  content: '',
  category: 'Personal preferences',
  source: 'User',
})

export function Memory() {
  const [memories, setMemories] = useState<Memory[]>([])
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState<MemoryCategory | 'All'>('All')
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingId, setEditingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<NewMemory>(emptyDraft)
  const [editorError, setEditorError] = useState<string | null>(null)
  const [editorPending, setEditorPending] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Memory | null>(null)
  const [deleteError, setDeleteError] = useState<string | null>(null)
  const [deletePending, setDeletePending] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)

  const loadMemories = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const result = await services.memory.getMemories()
      if (result.ok) setMemories(result.data)
      else setLoadError(result.error.message)
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Memory could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    let active = true
    services.memory.getMemories().then((result) => {
      if (!active) return
      if (result.ok) setMemories(result.data)
      else setLoadError(result.error.message)
      setLoading(false)
    }).catch((error: unknown) => {
      if (!active) return
      setLoadError(error instanceof Error ? error.message : 'Memory could not be loaded.')
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  const visible = useMemo(() => memories.filter((memory) => {
    const matchesCategory = category === 'All' || memory.category === category
    const query = search.trim().toLocaleLowerCase()
    const matchesSearch = !query || `${memory.title} ${memory.content} ${memory.category} ${memory.source}`.toLocaleLowerCase().includes(query)
    return matchesCategory && matchesSearch
  }), [memories, category, search])

  const categoryCounts = useMemo(() => MEMORY_CATEGORIES.map((item) => ({
    category: item,
    count: memories.filter((memory) => memory.category === item).length,
  })), [memories])

  const openCreate = () => {
    setEditingId(null)
    setDraft(emptyDraft())
    setEditorError(null)
    setFeedback(null)
    setEditorOpen(true)
  }

  const openEdit = (memory: Memory) => {
    setEditingId(memory.id)
    setDraft({
      title: memory.title,
      content: memory.content,
      category: memory.category,
      source: memory.source,
      ...(memory.sourceReference ? { sourceReference: memory.sourceReference } : {}),
    })
    setEditorError(null)
    setFeedback(null)
    setEditorOpen(true)
  }

  const saveMemory = async () => {
    const next: NewMemory = {
      ...draft,
      title: draft.title.trim(),
      content: draft.content.trim(),
      ...(draft.sourceReference?.trim() ? { sourceReference: draft.sourceReference.trim() } : { sourceReference: undefined }),
    }
    if (!next.title || !next.content || !isMemoryCategory(next.category)) {
      setEditorError('Add a title, content, and valid category before saving.')
      return
    }

    setEditorPending(true)
    setEditorError(null)
    try {
      if (editingId) {
        const existing = memories.find((memory) => memory.id === editingId)
        if (!existing) {
          setEditorError('This memory is no longer available. Reload the page and try again.')
          return
        }
        const result = await services.memory.updateMemory({ ...existing, ...next })
        if (!result.ok) {
          setEditorError(result.error.message)
          return
        }
        setMemories((current) => current.map((memory) => memory.id === result.data.id ? result.data : memory))
        setFeedback('Memory updated.')
      } else {
        const result = await services.memory.createMemory(next)
        if (!result.ok) {
          setEditorError(result.error.message)
          return
        }
        setMemories((current) => [result.data, ...current])
        setFeedback('Memory saved.')
      }
      setEditorOpen(false)
      setEditingId(null)
      setDraft(emptyDraft())
    } catch (error) {
      setEditorError(error instanceof Error ? error.message : 'Memory could not be saved.')
    } finally {
      setEditorPending(false)
    }
  }

  const deleteMemory = async () => {
    if (!deleteTarget) return
    setDeletePending(true)
    setDeleteError(null)
    try {
      const result = await services.memory.deleteMemory(deleteTarget.id)
      if (!result.ok) {
        setDeleteError(result.error.message)
        return
      }
      setMemories((current) => current.filter((memory) => memory.id !== result.data))
      setFeedback('Memory deleted.')
      setDeleteTarget(null)
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Memory could not be deleted.')
    } finally {
      setDeletePending(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">ALAD Context</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Memory</h2>
          <p className="mt-1 text-sm text-slate-500">Structured context saved on this device for future conversations.</p>
        </div>
        <button type="button" onClick={openCreate} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm shadow-blue-100 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><Plus size={16} /> Add memory</button>
      </header>

      {feedback && <p role="status" className="mb-4 flex items-center gap-2 text-sm font-medium text-emerald-700"><Check size={15} />{feedback}</p>}
      {loadError && <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"><span>{loadError}</span><button type="button" onClick={() => void loadMemories()} className="font-semibold underline">Retry loading</button></div>}

      <div className="grid gap-6 lg:grid-cols-[250px_minmax(0,1fr)]">
        <aside aria-label="Memory filters" className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm shadow-slate-100/70 lg:sticky lg:top-6 lg:h-fit">
          <button type="button" onClick={() => setCategory('All')} aria-pressed={category === 'All'} className={`mb-2 flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${category === 'All' ? 'bg-blue-50 text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}><span>All memories</span><span className="text-xs text-slate-400">{memories.length}</span></button>
          <nav aria-label="Memory categories" className="grid gap-1 sm:grid-cols-2 lg:grid-cols-1">
            {categoryCounts.map(({ category: item, count }) => {
              const Icon = categoryIcons[item]
              return <button key={item} type="button" onClick={() => setCategory(item)} aria-pressed={category === item} className={`flex min-w-0 items-center gap-2 rounded-lg px-3 py-2.5 text-left text-sm transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${category === item ? 'bg-blue-50 font-semibold text-blue-700' : 'text-slate-600 hover:bg-slate-50'}`}><Icon size={15} className="shrink-0" /><span className="min-w-0 flex-1 truncate">{item}</span><span className="text-xs text-slate-400">{count}</span></button>
            })}
          </nav>
        </aside>

        <main className="min-w-0">
          <div className="mb-4 flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50"><Search size={15} className="shrink-0 text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search saved memory" aria-label="Search memories" className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400" /><span className="hidden text-xs text-slate-400 sm:inline">{visible.length} found</span></div>

          {loading ? <div role="status" className="py-16 text-center text-sm text-slate-500">Loading memory…</div> : loadError ? null : visible.length === 0 ? (
            <div className="grid min-h-64 place-items-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center"><div><span className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-blue-600"><BookOpen size={18} /></span><h3 className="mt-3 text-base font-semibold text-slate-800">{memories.length === 0 ? 'No memories saved yet' : 'No matching memories'}</h3><p className="mt-1 text-sm text-slate-500">{memories.length === 0 ? 'Save useful context here. Notes remain separate documents.' : 'Try a different search or category.'}</p>{memories.length === 0 && <button type="button" onClick={openCreate} className="mt-4 text-sm font-semibold text-blue-700">Add your first memory <ChevronRight className="inline" size={14} /></button>}</div></div>
          ) : (
            <div className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-100/70">
              {visible.map((memory) => {
                const Icon = categoryIcons[memory.category]
                return <article key={memory.id} className="flex flex-col gap-3 p-4 transition-colors hover:bg-slate-50/60 sm:flex-row sm:items-start sm:justify-between sm:gap-5 sm:p-5"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-blue-700"><Icon size={12} />{memory.category}</span><span className="text-xs text-slate-400">{memory.source}{memory.sourceReference ? ` · ${memory.sourceReference}` : ''}</span></div><h3 className="mt-2 text-sm font-bold text-slate-900">{memory.title}</h3><p className="mt-1 whitespace-pre-wrap text-sm leading-6 text-slate-600">{memory.content}</p><p className="mt-3 text-[11px] text-slate-400">Updated {new Date(memory.updatedAt).toLocaleDateString()}</p></div><div className="flex shrink-0 items-center gap-1"><button type="button" onClick={() => openEdit(memory)} className="h-9 rounded-lg px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label={`Edit ${memory.title}`}>Edit</button><button type="button" onClick={() => { setDeleteTarget(memory); setDeleteError(null) }} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100" aria-label={`Delete ${memory.title}`}><Trash2 size={15} /></button></div></article>
              })}
            </div>
          )}
        </main>
      </div>

      {editorOpen && <MemoryEditor draft={draft} editing={editingId !== null} error={editorError} pending={editorPending} onChange={setDraft} onClose={() => { if (!editorPending) setEditorOpen(false) }} onSave={() => void saveMemory()} />}
      {deleteTarget && <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/35 p-4 backdrop-blur-[2px]"><div role="dialog" aria-modal="true" aria-labelledby="delete-memory-title" aria-describedby="delete-memory-description" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl shadow-slate-950/15"><h2 id="delete-memory-title" className="text-base font-bold text-slate-950">Delete memory?</h2><p id="delete-memory-description" className="mt-2 text-sm text-slate-600">“{deleteTarget.title}” will be removed from this device.</p>{deleteError && <p role="alert" className="mt-3 text-sm text-red-700">{deleteError}</p>}<div className="mt-5 flex justify-end gap-2"><button type="button" disabled={deletePending} onClick={() => setDeleteTarget(null)} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">Cancel</button><button type="button" disabled={deletePending} onClick={() => void deleteMemory()} className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white transition hover:bg-red-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100 disabled:opacity-50">{deletePending ? 'Deleting…' : 'Delete'}</button></div></div></div>}
    </div>
  )
}

function MemoryEditor({ draft, editing, error, pending, onChange, onClose, onSave }: {
  draft: NewMemory
  editing: boolean
  error: string | null
  pending: boolean
  onChange: (draft: NewMemory) => void
  onClose: () => void
  onSave: () => void
}) {
  return <div className="fixed inset-0 z-[70] grid place-items-center bg-slate-950/30 p-4"><div role="dialog" aria-modal="true" aria-labelledby="memory-editor-title" className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl bg-white p-5 shadow-xl sm:p-6"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-600">Saved context</p><h2 id="memory-editor-title" className="mt-1 text-lg font-bold text-slate-950">{editing ? 'Edit memory' : 'Add memory'}</h2></div><button type="button" onClick={onClose} disabled={pending} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100" aria-label="Close memory editor"><X size={16} /></button></div><label className="mt-5 block text-xs font-semibold text-slate-600">Title<input autoFocus value={draft.title} onChange={(event) => onChange({ ...draft, title: event.target.value })} maxLength={120} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus-visible:ring-4 focus-visible:ring-blue-100" /></label><label className="mt-4 block text-xs font-semibold text-slate-600">Category<select value={draft.category} onChange={(event) => { if (isMemoryCategory(event.target.value)) onChange({ ...draft, category: event.target.value }) }} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus-visible:ring-4 focus-visible:ring-blue-100">{MEMORY_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}</select></label><label className="mt-4 block text-xs font-semibold text-slate-600">Memory<textarea value={draft.content} onChange={(event) => onChange({ ...draft, content: event.target.value })} rows={5} maxLength={4000} className="mt-1.5 w-full resize-y rounded-lg border border-slate-200 px-3 py-2 text-sm leading-6 outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus-visible:ring-4 focus-visible:ring-blue-100" /></label><label className="mt-4 block text-xs font-semibold text-slate-600">Source<select value={draft.source} onChange={(event) => onChange({ ...draft, source: event.target.value as MemorySource })} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus-visible:ring-4 focus-visible:ring-blue-100"><option value="User">User</option><option value="Assistant">Assistant</option><option value="Imported">Imported</option></select></label><label className="mt-4 block text-xs font-semibold text-slate-600">Source reference <span className="font-normal text-slate-400">(optional)</span><input value={draft.sourceReference ?? ''} onChange={(event) => onChange({ ...draft, sourceReference: event.target.value })} maxLength={240} className="mt-1.5 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm outline-none transition focus:border-blue-400 focus:ring-4 focus:ring-blue-50 focus-visible:ring-4 focus-visible:ring-blue-100" /></label>{error && <p role="alert" className="mt-4 flex items-center gap-2 text-sm text-red-700"><CircleAlert size={15} />{error}</p>}<div className="mt-6 flex justify-end gap-2"><button type="button" disabled={pending} onClick={onClose} className="h-10 rounded-xl border border-slate-200 px-4 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">Cancel</button><button type="button" disabled={pending} onClick={onSave} className="h-10 rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">{pending ? 'Saving…' : editing ? 'Save changes' : 'Save memory'}</button></div></div></div>
}
