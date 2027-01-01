import { useEffect, useMemo, useState } from 'react'
import { Pin, Plus, Search, Trash2 } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'
import type { Note } from '../types/domain'

const seed: Note[] = [
  { id: '1', title: 'Q4 planning ideas', content: 'Focus on activation, clearer onboarding, and weekly customer reviews.', category: 'Work', tags: ['planning','Q4'], pinned: true, updatedAt: '12 min ago' },
  { id: '2', title: 'Lisbon itinerary', content: 'Stay in Alfama, visit the museums, and leave room for a coastal day trip.', category: 'Personal', tags: ['travel'], pinned: false, updatedAt: 'Yesterday' },
  { id: '3', title: 'Meeting notes', content: 'Align on launch scope, owners, and the first release milestone.', category: 'Meetings', tags: ['launch'], pinned: false, updatedAt: 'Dec 26' },
]

export function Notes() {
  const [searchParams, setSearchParams] = useSearchParams()
  const [documentState, setDocumentState] = useState(() => {
    const shouldCreate = new URLSearchParams(window.location.search).get('create') === '1'
    const initialNote: Note | null = shouldCreate ? { id: crypto.randomUUID(), title: 'Untitled note', content: '', category: 'Work', tags: [], pinned: false, updatedAt: 'Just now' } : null
    const notes = initialNote ? [initialNote, ...seed] : seed
    return { notes, selected: initialNote?.id ?? seed[0].id }
  })
  const { notes, selected } = documentState
  const setNotes = (updateNotes: Note[] | ((current: Note[]) => Note[])) => setDocumentState((current) => ({
    ...current,
    notes: typeof updateNotes === 'function' ? updateNotes(current.notes) : updateNotes,
  }))
  const [search, setSearch] = useState('')
  const setSelected = (id: string) => setDocumentState((current) => ({ ...current, selected: id }))
  const active = notes.find((note) => note.id === selected) ?? notes[0]
  const visible = useMemo(() => notes.filter((note) => `${note.title} ${note.content} ${note.tags.join(' ')}`.toLowerCase().includes(search.toLowerCase())).sort((a,b) => Number(b.pinned) - Number(a.pinned)), [notes, search])

  const add = () => {
    const note: Note = { id: crypto.randomUUID(), title: 'Untitled note', content: '', category: 'Work', tags: [], pinned: false, updatedAt: 'Just now' }
    setDocumentState((current) => ({ notes: [note, ...current.notes], selected: note.id }))
  }

  useEffect(() => {
    if (searchParams.get('create') !== '1') return
    setSearchParams({}, { replace: true })
  }, [searchParams, setSearchParams])

  const update = (patch: Partial<Note>) => setDocumentState((current) => ({ ...current, notes: current.notes.map((note) => note.id === current.selected ? { ...note, ...patch, updatedAt: 'Just now' } : note) }))

  return (
    <div className="grid min-h-[calc(100vh-64px)] grid-cols-1 overflow-hidden bg-white lg:h-[calc(100vh-64px)] lg:grid-cols-[280px_1fr]">
      <aside aria-label="Notes list" className="flex max-h-[min(34vh,18rem)] min-h-0 flex-col border-b border-slate-200 bg-slate-50/70 p-3 lg:max-h-none lg:border-b-0 lg:border-r">
        <div className="mb-3 flex gap-2"><div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 shadow-sm transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50"><Search size={14} className="text-slate-400" /><input aria-label="Search notes" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notes" className="min-w-0 flex-1 bg-transparent text-xs outline-none" /></div><button type="button" onClick={add} aria-label="Create note" className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-blue-600 text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100"><Plus size={17} /></button></div>
        <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">{visible.length === 0 ? <p className="rounded-xl px-3 py-5 text-center text-xs leading-5 text-slate-400">No notes match your search.</p> : visible.map((note) => <button key={note.id} type="button" onClick={() => setSelected(note.id)} aria-current={selected === note.id ? 'true' : undefined} className={`w-full rounded-xl p-3 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-blue-300 ${selected === note.id ? 'bg-white shadow-sm ring-1 ring-blue-200' : 'hover:bg-white'}`}><div className="flex items-center gap-2"><p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{note.title}</p>{note.pinned && <Pin size={12} className="text-blue-600" />}</div><p className="mt-1 truncate text-xs text-slate-400">{note.content}</p></button>)}</div>
      </aside>
      {active ? <main className="flex min-w-0 flex-col bg-white"><header aria-label="Note actions" className="flex h-14 items-center justify-end gap-1 border-b border-slate-200 bg-white/90 px-4"><button type="button" aria-pressed={active.pinned} onClick={() => update({ pinned: !active.pinned })} className={`grid h-9 w-9 place-items-center rounded-xl transition focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 ${active.pinned ? 'bg-blue-50 text-blue-600' : 'text-slate-400 hover:bg-slate-100'}`} aria-label="Pin note"><Pin size={15} /></button><button type="button" onClick={() => { setNotes((current) => current.filter((note) => note.id !== active.id)); setSelected(notes.find((note) => note.id !== active.id)?.id ?? '') }} className="grid h-9 w-9 place-items-center rounded-xl text-slate-400 transition hover:bg-red-50 hover:text-red-500 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100" aria-label="Delete note"><Trash2 size={15} /></button></header><div className="mx-auto w-full max-w-3xl p-5 sm:p-8"><input aria-label="Note title" value={active.title} onChange={(event) => update({ title: event.target.value })} className="w-full rounded-lg text-2xl font-bold tracking-tight text-slate-950 outline-none placeholder:text-slate-300 focus-visible:ring-2 focus-visible:ring-blue-100 sm:text-3xl" /><div className="mt-3 flex items-center gap-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500">{active.category}</span><span className="text-[10px] text-slate-400">Saved {active.updatedAt}</span></div><textarea aria-label="Note content" value={active.content} onChange={(event) => update({ content: event.target.value })} placeholder="Start writing in Markdown…" className="mt-6 min-h-[min(48vh,32rem)] w-full resize-y rounded-lg text-sm leading-7 text-slate-700 outline-none placeholder:text-slate-400 focus-visible:ring-2 focus-visible:ring-blue-100" /></div></main> : <div className="grid place-items-center text-sm text-slate-500"><button type="button" onClick={add} className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"><Plus size={16} /> Create note</button></div>}
    </div>
  )
}
