import { useMemo, useState } from 'react'
import { Pin, Plus, Search, Trash2 } from 'lucide-react'
import type { Note } from '../types/domain'

const seed: Note[] = [
  { id: '1', title: 'Q4 planning ideas', content: 'Focus on activation, clearer onboarding, and weekly customer reviews.', category: 'Work', tags: ['planning','Q4'], pinned: true, updatedAt: '12 min ago' },
  { id: '2', title: 'Lisbon itinerary', content: 'Stay in Alfama, visit the museums, and leave room for a coastal day trip.', category: 'Personal', tags: ['travel'], pinned: false, updatedAt: 'Yesterday' },
  { id: '3', title: 'Meeting notes', content: 'Align on launch scope, owners, and the first release milestone.', category: 'Meetings', tags: ['launch'], pinned: false, updatedAt: 'Dec 26' },
]

export function Notes() {
  const [notes, setNotes] = useState(seed)
  const [search, setSearch] = useState('')
  const [selected, setSelected] = useState(seed[0].id)
  const active = notes.find((note) => note.id === selected) ?? notes[0]
  const visible = useMemo(() => notes.filter((note) => `${note.title} ${note.content} ${note.tags.join(' ')}`.toLowerCase().includes(search.toLowerCase())).sort((a,b) => Number(b.pinned) - Number(a.pinned)), [notes, search])

  const add = () => {
    const note: Note = { id: crypto.randomUUID(), title: 'Untitled note', content: '', category: 'Work', tags: [], pinned: false, updatedAt: 'Just now' }
    setNotes((current) => [note, ...current]); setSelected(note.id)
  }

  const update = (patch: Partial<Note>) => setNotes((current) => current.map((note) => note.id === selected ? { ...note, ...patch, updatedAt: 'Just now' } : note))

  return (
    <div className="grid h-[calc(100vh-64px)] overflow-hidden lg:grid-cols-[280px_1fr]">
      <aside className="hidden border-r border-slate-200 bg-slate-50/50 p-3 lg:flex lg:flex-col">
        <div className="mb-3 flex gap-2"><div className="flex h-10 flex-1 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3"><Search size={14} className="text-slate-400" /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search notes" className="min-w-0 flex-1 bg-transparent text-xs outline-none" /></div><button type="button" onClick={add} className="grid h-10 w-10 place-items-center rounded-xl bg-blue-600 text-white"><Plus size={17} /></button></div>
        <div className="space-y-1 overflow-y-auto">{visible.map((note) => <button key={note.id} type="button" onClick={() => setSelected(note.id)} className={`w-full rounded-xl p-3 text-left ${selected === note.id ? 'bg-white shadow-sm ring-1 ring-slate-200' : 'hover:bg-white'}`}><div className="flex items-center gap-2"><p className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-800">{note.title}</p>{note.pinned && <Pin size={12} className="text-blue-600" />}</div><p className="mt-1 truncate text-xs text-slate-400">{note.content}</p></button>)}</div>
      </aside>
      {active ? <main className="flex min-w-0 flex-col bg-white"><header className="flex h-14 items-center justify-end gap-1 border-b border-slate-200 px-4"><button type="button" onClick={() => update({ pinned: !active.pinned })} className={`grid h-8 w-8 place-items-center rounded-lg ${active.pinned ? 'bg-blue-50 text-blue-600' : 'text-slate-400 hover:bg-slate-100'}`} aria-label="Pin note"><Pin size={15} /></button><button type="button" onClick={() => { setNotes((current) => current.filter((note) => note.id !== active.id)); setSelected(notes.find((note) => note.id !== active.id)?.id ?? '') }} className="grid h-8 w-8 place-items-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500" aria-label="Delete note"><Trash2 size={15} /></button></header><div className="mx-auto w-full max-w-3xl p-5 sm:p-8"><input value={active.title} onChange={(event) => update({ title: event.target.value })} className="w-full text-2xl font-bold text-slate-950 outline-none" /><div className="mt-3 flex items-center gap-2"><span className="rounded-full bg-slate-100 px-2 py-1 text-[10px] font-semibold text-slate-500">{active.category}</span><span className="text-[10px] text-slate-400">Saved {active.updatedAt}</span></div><textarea value={active.content} onChange={(event) => update({ content: event.target.value })} placeholder="Start writing in Markdown…" className="mt-6 min-h-[300px] w-full resize-none text-sm leading-7 text-slate-700 outline-none" /></div></main> : <div className="grid place-items-center text-sm text-slate-500"><button type="button" onClick={add} className="flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white"><Plus size={16} /> Create note</button></div>}
    </div>
  )
}
