import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { FileText, Pin, Plus, Search, Tag, Trash2, X } from 'lucide-react'
import type { Note } from '../types/domain'
import { services } from '../services/serviceRegistry'

const NOTE_CATEGORIES = ['Work', 'Personal', 'Ideas', 'Meetings', 'Reference', 'Projects'] as const

function formatNoteDate(value: string) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' }).format(date)
}

export function Notes() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle')
  const [notes, setNotes] = useState<Note[]>([])
  const [selected, setSelected] = useState<Note['id']>('')
  const [search, setSearch] = useState('')
  const [creating, setCreating] = useState(false)
  const [deleteTarget, setDeleteTarget] = useState<Note | null>(null)
  const [deleting, setDeleting] = useState(false)
  const [tagDraft, setTagDraft] = useState('')
  const saveTimerRef = useRef<number | null>(null)
  const pendingNoteRef = useRef<Note | null>(null)

  const fetchNotes = useCallback(() => services.notes.getNotes(), [])

  useEffect(() => {
    let active = true

    fetchNotes()
      .then((result) => {
        if (!active) return
        if (result.ok) {
          setNotes(result.data)
          setSelected(result.data[0]?.id ?? '')
          setLoadError(null)
        } else {
          setLoadError(result.error.message)
        }
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(cause instanceof Error ? cause.message : 'Notes could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      if (saveTimerRef.current !== null) {
        window.clearTimeout(saveTimerRef.current)
        if (pendingNoteRef.current) {
          void services.notes.updateNote(pendingNoteRef.current)
          pendingNoteRef.current = null
        }
      }
    }
  }, [fetchNotes])

  const retryLoad = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const result = await fetchNotes()
      if (result.ok) {
        setNotes(result.data)
        setSelected(result.data[0]?.id ?? '')
      } else {
        setLoadError(result.error.message)
      }
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Notes could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  const addNote = useCallback(async () => {
    if (creating) return
    setCreating(true)
    setError(null)
    try {
      const now = new Date().toISOString()
      const result = await services.notes.createNote({
        title: 'Untitled note',
        content: '',
        category: 'Work',
        tags: [],
        pinned: false,
        updatedAt: now,
        createdAt: now,
        updatedAtISO: now,
      })
      if (result.ok) {
        setNotes((current) => [result.data, ...current])
        setSelected(result.data.id)
        setSaveStatus('saved')
      } else {
        setError(result.error.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Note could not be created.')
    } finally {
      setCreating(false)
    }
  }, [creating])

  useEffect(() => {
    if (loading || searchParams.get('create') !== '1') return
    let active = true
    setSearchParams({}, { replace: true })
    const now = new Date().toISOString()
    services.notes.createNote({
      title: 'Untitled note',
      content: '',
      category: 'Work',
      tags: [],
      pinned: false,
      updatedAt: now,
      createdAt: now,
      updatedAtISO: now,
    })
      .then((result) => {
        if (!active) return
        if (result.ok) {
          setNotes((current) => [result.data, ...current])
          setSelected(result.data.id)
          setSaveStatus('saved')
        } else {
          setError(result.error.message)
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Note could not be created.')
      })
    return () => { active = false }
  }, [loading, searchParams, setSearchParams])

  const active = useMemo(() => notes.find((note) => note.id === selected) ?? null, [notes, selected])

  const persistNote = useCallback(async (updated: Note) => {
    setSaveStatus('saving')
    setError(null)
    try {
      const result = await services.notes.updateNote(updated)
      if (result.ok) {
        setNotes((current) => current.map((note) => note.id === result.data.id ? result.data : note))
        setSaveStatus('saved')
      } else {
        setError(result.error.message)
        setSaveStatus('idle')
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Note could not be saved.')
      setSaveStatus('idle')
    }
  }, [])

  const updateNote = (patch: Partial<Note>, immediate = false) => {
    if (!active) return
    const now = new Date().toISOString()
    const nextNote: Note = {
      ...active,
      ...patch,
      updatedAt: now,
      updatedAtISO: now,
    }
    setNotes((current) => current.map((note) => note.id === active.id ? nextNote : note))
    setError(null)

    if (saveTimerRef.current !== null) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
    }

    if (immediate) {
      pendingNoteRef.current = null
      void persistNote(nextNote)
    } else {
      pendingNoteRef.current = nextNote
      setSaveStatus('saving')
      saveTimerRef.current = window.setTimeout(() => {
        saveTimerRef.current = null
        pendingNoteRef.current = null
        void persistNote(nextNote)
      }, 280)
    }
  }

  const addTag = () => {
    if (!active) return
    const normalized = tagDraft.trim()
    if (!normalized || active.tags.includes(normalized)) return
    updateNote({ tags: [...active.tags, normalized] }, true)
    setTagDraft('')
  }

  const removeTag = (tag: string) => {
    if (!active) return
    updateNote({ tags: active.tags.filter((item) => item !== tag) }, true)
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    setError(null)
    if (saveTimerRef.current !== null && pendingNoteRef.current?.id === deleteTarget.id) {
      window.clearTimeout(saveTimerRef.current)
      saveTimerRef.current = null
      pendingNoteRef.current = null
    }
    try {
      const result = await services.notes.deleteNote(deleteTarget.id)
      if (result.ok) {
        setNotes((current) => {
          const remaining = current.filter((note) => note.id !== result.data)
          if (selected === result.data) {
            setSelected(remaining[0]?.id ?? '')
          }
          return remaining
        })
        setDeleteTarget(null)
      } else {
        setError(result.error.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Note could not be deleted.')
    } finally {
      setDeleting(false)
    }
  }

  const filteredNotes = useMemo(() => {
    const query = search.trim().toLowerCase()
    const matching = notes.filter((note) =>
      !query || `${note.title} ${note.content} ${note.category} ${note.tags.join(' ')}`.toLowerCase().includes(query),
    )
    return [...matching].sort((a, b) => Number(b.pinned) - Number(a.pinned))
  }, [notes, search])

  return (
    <div className="grid min-h-[calc(100vh-64px)] grid-cols-1 overflow-hidden bg-white lg:h-[calc(100vh-64px)] lg:grid-cols-[280px_1fr]">
      <aside aria-label="Notes list" className="flex max-h-[min(34vh,18rem)] min-h-0 flex-col border-b border-slate-200 bg-slate-50/70 p-3 lg:max-h-none lg:border-b-0 lg:border-r">
        <div className="mb-3 flex gap-2">
          <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
            <Search size={14} className="text-slate-400" />
            <input aria-label="Search notes" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notes" className="min-w-0 flex-1 bg-transparent text-xs outline-none" />
          </div>
          <button type="button" disabled={creating} onClick={() => void addNote()} aria-label="Create note" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50">
            <Plus size={17} />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {loading ? (
            <p role="status" className="px-3 py-6 text-center text-xs text-slate-400">Loading notes…</p>
          ) : filteredNotes.length === 0 ? (
            <p className="rounded-xl px-3 py-5 text-center text-xs leading-5 text-slate-400">
              {notes.length === 0 ? 'No notes yet. Click + to create one.' : 'No notes match your search.'}
            </p>
          ) : filteredNotes.map((note) => (
            <button
              key={note.id}
              type="button"
              onClick={() => setSelected(note.id)}
              aria-current={selected === note.id ? 'true' : undefined}
              className={`w-full rounded-xl p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-300 ${selected === note.id ? 'bg-white shadow-sm ring-1 ring-blue-200' : 'hover:bg-white'}`}
            >
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{note.title || 'Untitled note'}</p>
                {note.pinned && <Pin size={12} className="shrink-0 text-blue-600" />}
              </div>
              <p className="mt-1 truncate text-xs text-slate-400">{note.content || 'Empty note'}</p>
            </button>
          ))}
        </div>
      </aside>
      <main className="flex min-w-0 flex-col bg-white overflow-y-auto">
        {loadError && (
          <div role="alert" className="mx-4 mt-3 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-xs text-red-700">
            <span>{loadError}</span>
            <button type="button" onClick={() => void retryLoad()} className="font-semibold underline">Retry loading</button>
          </div>
        )}
        {error && <div role="alert" className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
        <header aria-label="Note actions" className="flex h-14 items-center justify-between border-b border-slate-200 bg-white/90 px-4">
          {active ? (
            <>
              <span className="text-xs text-slate-400">
                {saveStatus === 'saving' ? 'Saving…' : `Saved ${formatNoteDate(active.updatedAtISO ?? active.updatedAt)}`}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-pressed={active.pinned}
                  onClick={() => updateNote({ pinned: !active.pinned }, true)}
                  className={`grid h-9 w-9 place-items-center rounded-xl transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${active.pinned ? 'bg-blue-50 text-blue-600' : 'text-slate-400 hover:bg-slate-100'}`}
                  aria-label="Pin note"
                >
                  <Pin size={15} />
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(active)}
                  className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100"
                  aria-label="Delete note"
                >
                  <Trash2 size={15} />
                </button>
              </div>
            </>
          ) : (
            <div className="text-sm text-slate-500">Select a note to view actions</div>
          )}
        </header>
        <div className="mx-auto w-full max-w-3xl flex-1 p-5 sm:p-8">
          {active ? (
            <div>
              <input
                aria-label="Note title"
                value={active.title}
                onChange={(event) => updateNote({ title: event.target.value })}
                placeholder="Note title"
                className="w-full rounded-lg text-2xl font-bold tracking-tight text-slate-950 outline-none placeholder:text-slate-300 focus-visible:ring-2 focus-visible:ring-blue-100 sm:text-3xl"
              />
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <select
                  aria-label="Note category"
                  value={active.category}
                  onChange={(event) => updateNote({ category: event.target.value }, true)}
                  className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-600 outline-none focus:border-blue-300"
                >
                  {NOTE_CATEGORIES.map((category) => <option key={category} value={category}>{category}</option>)}
                  {!NOTE_CATEGORIES.includes(active.category as (typeof NOTE_CATEGORIES)[number]) && (
                    <option value={active.category}>{active.category}</option>
                  )}
                </select>
                {active.tags.map((tag) => (
                  <span key={tag} className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-0.5 text-[11px] font-medium text-blue-700">
                    #{tag}
                    <button type="button" onClick={() => removeTag(tag)} aria-label={`Remove tag ${tag}`} className="rounded-full p-0.5 hover:bg-blue-100"><X size={10} /></button>
                  </span>
                ))}
                <div className="inline-flex items-center gap-1 rounded-full border border-dashed border-slate-300 px-2 py-0.5">
                  <Tag size={11} className="text-slate-400" />
                  <input
                    aria-label="Add tag"
                    value={tagDraft}
                    onChange={(event) => setTagDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addTag()
                      }
                    }}
                    placeholder="Add tag"
                    className="w-16 bg-transparent text-[11px] text-slate-700 outline-none placeholder:text-slate-400"
                  />
                </div>
              </div>
              <textarea
                aria-label="Note content"
                value={active.content}
                onChange={(event) => updateNote({ content: event.target.value })}
                placeholder="Start writing in Markdown…"
                className="mt-6 min-h-[min(48vh,32rem)] w-full resize-y rounded-lg text-sm leading-7 text-slate-700 outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-blue-100"
              />
            </div>
          ) : (
            <div className="grid min-h-72 place-items-center text-center">
              <div>
                <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 text-blue-600"><FileText size={20} /></span>
                <h3 className="mt-3 text-base font-semibold text-slate-800">{notes.length === 0 ? 'No notes yet' : 'Select a note'}</h3>
                <p className="mt-1 text-sm text-slate-500">{notes.length === 0 ? 'Capture ideas, meeting notes, and references in one place.' : 'Choose a note from the list or create a new one.'}</p>
                <button type="button" onClick={() => void addNote()} className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white hover:bg-blue-700"><Plus size={14} /> New note</button>
              </div>
            </div>
          )}
        </div>
      </main>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-note-title" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <h2 id="delete-note-title" className="text-base font-bold text-slate-950">Delete note?</h2>
            <p className="mt-2 text-sm text-slate-600">“{deleteTarget.title || 'Untitled note'}” will be removed from this browser.</p>
            <div className="mt-5 flex justify-end gap-2">
              <button type="button" disabled={deleting} onClick={() => setDeleteTarget(null)} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-50">Cancel</button>
              <button type="button" disabled={deleting} onClick={() => void confirmDelete()} className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50">{deleting ? 'Deleting…' : 'Delete'}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
