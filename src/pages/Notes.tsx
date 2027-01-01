import { useEffect, useState } from 'react'
import { Pin, Plus, Search, Trash2 } from 'lucide-react'
import type { Note } from '../types/domain'
import { services } from '../services/serviceRegistry'

export function Notes() {
  const [error, setError] = useState<string | null>(null)
  const [notes, setNotes] = useState<Note[]>([])
  const [selected, setSelected] = useState<Note['id']>('')

  useEffect(() => {
    let active = true

    services.notes.getNotes()
      .then((result) => {
        if (!active) return
        if (result.ok) {
          setNotes(result.data)
          setSelected(result.data[0]?.id ?? '')
        } else {
          setError(result.error.message)
        }
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Notes could not be loaded.')
      })

    return () => {
      active = false
    }
  }, [])

  const [search, setSearch] = useState('')

  const addNote = async () => {
    setError(null)
    try {
      const result = await services.notes.createNote({
        title: 'Untitled note',
        content: '',
        category: 'Work',
        tags: [],
        pinned: false,
        updatedAt: new Date().toISOString(),
      })
      if (result.ok) {
        setNotes((current) => [result.data, ...current])
        setSelected(result.data.id)
      } else {
        setError(result.error.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Note could not be created.')
    }
  }

  const selectNote = (id: Note['id']) => setSelected(id)

  const updateNote = async (patch: Partial<Note>) => {
    if (!active) return
    setError(null)
    try {
      const result = await services.notes.updateNote({ ...active, ...patch })
      if (result.ok) {
        setNotes((current) =>
          current.map((note) => (note.id === selected ? result.data : note))
        )
      } else {
        setError(result.error.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Note could not be updated.')
    }
  }

  const deleteNote = async (id: Note['id']) => {
    setError(null)
    try {
      const result = await services.notes.deleteNote(id)
      if (result.ok) {
        setNotes((current) => current.filter((note) => note.id !== id))
        if (selected === id) {
          setSelected(notes[0]?.id ?? '')
        }
      } else {
        setError(result.error.message)
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Note could not be deleted.')
    }
  }

  const active = notes.find((note) => note.id === selected) ?? notes[0] ?? null

  return (
    <div className="alad-notes-page grid min-h-[calc(100vh-64px)] grid-cols-1 overflow-hidden bg-white lg:h-[calc(100vh-64px)] lg:grid-cols-[280px_1fr]">
      <aside aria-label="Notes list" className="alad-notes-sidebar flex max-h-[min(34vh,18rem)] min-h-0 flex-col border-b border-slate-200 bg-slate-50/70 p-3 lg:max-h-none lg:border-b-0 lg:border-r">
        <div className="mb-3 flex gap-2">
          <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
            <Search size={14} className="text-slate-400" />
            <input aria-label="Search notes" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notes" className="min-w-0 flex-1 bg-transparent text-xs outline-none" />
          </div>
          <button type="button" onClick={addNote} aria-label="Create note" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">
            <Plus size={17} />
          </button>
        </div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
          {notes.length === 0 ? (
            <p className="rounded-xl px-3 py-5 text-center text-xs leading-5 text-slate-400">No notes match your search.</p>
          ) : notes.filter((note) =>
            `${note.title} ${note.content} ${note.tags.join(' ')}`.toLowerCase().includes(search.toLowerCase())
          ).map((note) => (
            <button
              key={note.id}
              type="button"
              onClick={() => selectNote(note.id)}
              aria-current={selected === note.id ? 'true' : undefined}
              className={`w-full rounded-xl p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-300 ${selected === note.id ? 'bg-white shadow-sm ring-1 ring-blue-200' : 'hover:bg-white'}`}
            >
              <div className="flex items-center gap-2">
                <p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{note.title}</p>
                {note.pinned && <Pin size={12} className="text-blue-600" />}
              </div>
              <p className="mt-1 truncate text-xs text-slate-400">{note.content}</p>
            </button>
          ))}
        </div>
      </aside>
      <main className="alad-notes-editor flex min-w-0 flex-col bg-white">
        {error && <div role="alert" className="mx-4 mt-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700">{error}</div>}
        <header aria-label="Note actions" className="alad-notes-toolbar border-b border-slate-200 bg-white/90 px-4">
          {selected ? (
            <div>
              <button
                type="button"
                aria-pressed={active.pinned}
                onClick={() => updateNote({ pinned: !active.pinned })}
                className={`grid h-9 w-9 place-items-center rounded-xl transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${active.pinned ? 'bg-blue-50 text-blue-600' : 'text-slate-400 hover:bg-slate-100'}`}
                aria-label="Pin note"
              >
                <Pin size={15} />
              </button>
              <button
                type="button"
                onClick={() => {
                  deleteNote(selected)
                  setSelected(notes[0]?.id ?? '')
                }}
                className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100"
                aria-label="Delete note"
              >
                <Trash2 size={15} />
              </button>
            </div>
          ) : (
            <div className="p-4 text-sm text-slate-500">
              Select a note to view actions
            </div>
          )}
        </header>
        <div className="mx-auto w-full max-w-3xl p-5 sm:p-8">
          {active ? (
            <div>
              <input
                aria-label="Note title"
                value={active.title}
                onChange={(event) => updateNote({ title: event.target.value })}
                className="w-full rounded-lg text-2xl font-bold tracking-tight text-slate-950 outline-none placeholder:text-slate-300 focus-visible:ring-2 focus-visible:ring-blue-100 sm:text-3xl"
              />
              <div className="mt-3 flex items-center gap-2">
                <span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500">{active.category}</span>
                <span className="text-[10px] text-slate-400">Saved {active.updatedAt}</span>
              </div>
              <textarea
                aria-label="Note content"
                value={active.content}
                onChange={(event) => updateNote({ content: event.target.value })}
                placeholder="Start writing in Markdown…"
                className="mt-6 min-h-[min(48vh,32rem)] w-full resize-y rounded-lg text-sm leading-7 text-slate-700 outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-blue-100"
              />
            </div>
          ) : null}
        </div>
      </main>
    </div>
  )
}