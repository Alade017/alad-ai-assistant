import { useRef, useState } from 'react'
import { FileText, Image, Search, Trash2, Upload } from 'lucide-react'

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
  const imageCount = files.filter((file) => file.type === 'Image' || file.type.toLowerCase().startsWith('image/')).length
  const summaries = [
    { label: 'All files', count: files.length, icon: FileText, detail: 'Items in this workspace' },
    { label: 'Images', count: imageCount, icon: Image, detail: 'Image files' },
    { label: 'Other files', count: files.length - imageCount, icon: FileText, detail: 'Documents and other formats' },
  ]

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600">Workspace library</p>
          <h2 className="mt-1 text-2xl font-bold tracking-tight text-slate-950">Files</h2>
          <p className="mt-1 text-sm text-slate-500">Local preview only · files are not uploaded to a server.</p>
        </div>
        <button type="button" onClick={() => inputRef.current?.click()} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm shadow-blue-100 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">
          <Upload size={16} /> Upload file
        </button>
        <input ref={inputRef} type="file" multiple className="hidden" onChange={(event) => handleFiles(event.target.files)} />
      </header>

      <section aria-label="File summary" className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {summaries.map(({ label, count, icon: Icon, detail }) => (
          <div key={label} className="rounded-2xl border border-slate-200/90 bg-white p-4 shadow-sm shadow-slate-100/70">
            <div className="flex items-center justify-between gap-3">
              <span className="text-sm font-medium text-slate-500">{label}</span>
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-blue-600"><Icon size={17} /></span>
            </div>
            <p className="mt-3 text-2xl font-bold tabular-nums tracking-tight text-slate-950">{count}</p>
            <p className="mt-0.5 text-xs text-slate-400">{detail}</p>
          </div>
        ))}
      </section>

      <div className="mb-4 flex h-11 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 transition focus-within:border-blue-300 focus-within:ring-4 focus-within:ring-blue-50">
        <Search size={16} className="shrink-0 text-slate-400" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search files by name" aria-label="Search files by name" className="min-w-0 flex-1 bg-transparent text-sm text-slate-800 outline-none placeholder:text-slate-400" />
        {search && <span role="status" className="text-xs tabular-nums text-slate-400">{visible.length} found</span>}
      </div>

      <section aria-label="Your files" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm shadow-slate-100/70">
        {visible.length > 0 ? visible.map((file) => {
          const isImage = file.type === 'Image' || file.type.toLowerCase().startsWith('image/')
          const Icon = isImage ? Image : FileText
          return (
            <div key={file.id} className="group flex min-w-0 items-center gap-3 border-b border-slate-100 px-4 py-3.5 transition-colors last:border-0 hover:bg-slate-50/70 sm:gap-4 sm:px-5">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${isImage ? 'bg-violet-50 text-violet-600' : 'bg-blue-50 text-blue-600'}`}><Icon size={17} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{file.name}</p>
                <p className="mt-1 truncate text-xs text-slate-400">{file.type} <span aria-hidden="true">·</span> {file.size}</p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {file.url && <button type="button" onClick={() => window.open(file.url)} aria-label={`Preview ${file.name}`} className="h-9 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">Preview</button>}
                <button type="button" onClick={() => setFiles((current) => current.filter((item) => item.id !== file.id))} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100" aria-label={`Delete ${file.name}`}><Trash2 size={15} /></button>
              </div>
            </div>
          )
        }) : (
          <div className="grid min-h-56 place-items-center px-6 py-12 text-center">
            <div>
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-slate-500"><Search size={18} /></span>
              <h3 className="mt-3 text-sm font-semibold text-slate-800">{files.length === 0 ? 'No files yet' : 'No matching files'}</h3>
              <p className="mt-1 text-sm text-slate-500">{files.length === 0 ? 'Upload a file to see it in your workspace.' : 'Try another file name or clear your search.'}</p>
            </div>
          </div>
        )}
      </section>
      <p className="mt-3 text-right text-xs text-slate-400">{visible.length} of {files.length} files</p>
    </div>
  )
}
