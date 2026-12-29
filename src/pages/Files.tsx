import { useRef, useState } from 'react'
import { FileText, Folder, Image, Trash2, Upload } from 'lucide-react'

interface LocalFile { id: string; name: string; size: string; type: string; url?: string }

export function Files() {
  const inputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<LocalFile[]>([
    { id: '1', name: 'Quarterly planning.pdf', size: '2.4 MB', type: 'PDF' },
    { id: '2', name: 'Product overview.png', size: '840 KB', type: 'Image' },
    { id: '3', name: 'Meeting notes.md', size: '18 KB', type: 'Markdown' },
  ])
  const [search, setSearch] = useState('')

  const handleFiles = (selected: FileList | null) => {
    if (!selected) return
    setFiles((current) => [...Array.from(selected).map((file) => ({ id: crypto.randomUUID(), name: file.name, size: `${Math.max(1, Math.round(file.size / 1024))} KB`, type: file.type || 'File', url: URL.createObjectURL(file) })), ...current])
  }

  const visible = files.filter((file) => file.name.toLowerCase().includes(search.toLowerCase()))

  return (
    <div className="mx-auto max-w-5xl p-4 sm:p-6 lg:p-8"><div className="mb-6 flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-xl font-bold text-slate-950">Files</h2><p className="mt-1 text-sm text-slate-500">Local preview only · not uploaded to a server</p></div><button type="button" onClick={() => inputRef.current?.click()} className="flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white"><Upload size={16} /> Upload file</button><input ref={inputRef} type="file" multiple className="hidden" onChange={(event) => handleFiles(event.target.files)} /></div>
      <div className="mb-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{[['Documents',3,FileText],['Images',1,Image],['Folders',4,Folder],['All files',files.length,FileText]].map(([label,count,Icon]) => { const IconType = Icon as typeof FileText; return <button key={label as string} type="button" className="rounded-xl border border-slate-200 bg-white p-4 text-left hover:border-blue-200"><IconType size={17} className="text-slate-400" /><p className="mt-3 text-sm font-semibold text-slate-800">{label as string}</p><p className="mt-0.5 text-[11px] text-slate-400">{count as number} items</p></button>})}</div>
      <div className="mb-3 flex h-10 items-center rounded-xl border border-slate-200 bg-white px-3"><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search files" className="w-full bg-transparent text-sm outline-none" /></div>
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">{visible.map((file) => <div key={file.id} className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-0"><span className="grid h-9 w-9 place-items-center rounded-lg bg-slate-50 text-slate-500"><FileText size={16} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-slate-800">{file.name}</p><p className="mt-0.5 text-[11px] text-slate-400">{file.type} · {file.size}</p></div>{file.url && <button type="button" onClick={() => window.open(file.url)} className="h-8 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600">Preview</button>}<button type="button" onClick={() => setFiles((current) => current.filter((item) => item.id !== file.id))} className="grid h-8 w-8 place-items-center rounded-lg text-slate-300 hover:bg-red-50 hover:text-red-500" aria-label="Delete file"><Trash2 size={15} /></button></div>)}</section>
    </div>
  )
}
