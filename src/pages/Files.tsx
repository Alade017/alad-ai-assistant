import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Download, ExternalLink, FileText, Image, Search, Trash2, Upload } from 'lucide-react'
import type { FileMetadata } from '../types/domain'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'

const MAX_FILE_SIZE_BYTES = 25 * 1024 * 1024 // 25 MB
const SUPPORTED_EXTENSIONS = new Set([
  'pdf', 'txt', 'md', 'csv', 'json', 'doc', 'docx', 'xls', 'xlsx', 'ppt', 'pptx',
  'png', 'jpg', 'jpeg', 'gif', 'webp', 'svg',
])

function formatFileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

function isSupportedFile(file: globalThis.File) {
  const extension = file.name.split('.').pop()?.toLowerCase() ?? ''
  if (SUPPORTED_EXTENSIONS.has(extension)) return true
  if (file.type.startsWith('image/') || file.type.startsWith('text/')) return true
  return file.type === 'application/pdf' || file.type === 'application/json'
}

export function Files() {
  const inputRef = useRef<HTMLInputElement>(null)
  const previewUrlsRef = useRef<Map<string, string>>(new Map())
  const [files, setFiles] = useState<FileMetadata[]>([])
  const [previewUrls, setPreviewUrls] = useState<Record<string, string>>({})
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [search, setSearch] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<FileMetadata | null>(null)
  const [deleting, setDeleting] = useState(false)

  const fetchFiles = useCallback(() => services.fileMetadata.getFiles(), [])

  useEffect(() => {
    let active = true
    const urls = previewUrlsRef.current

    fetchFiles()
      .then((result) => {
        if (!active) return
        if (result.ok) {
          setFiles(result.data)
          setLoadError(null)
        } else {
          setLoadError(result.error.message)
        }
      })
      .catch((cause: unknown) => {
        if (active) setLoadError(cause instanceof Error ? cause.message : 'Files could not be loaded.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      for (const url of urls.values()) {
        void services.fileStorage.deletePreview(url)
      }
      urls.clear()
    }
  }, [fetchFiles])

  const retryLoad = async () => {
    setLoading(true)
    setLoadError(null)
    try {
      const result = await fetchFiles()
      if (result.ok) setFiles(result.data)
      else setLoadError(result.error.message)
    } catch (cause) {
      setLoadError(cause instanceof Error ? cause.message : 'Files could not be loaded.')
    } finally {
      setLoading(false)
    }
  }

  const handleFiles = async (selected: FileList | null) => {
    if (!selected || selected.length === 0 || uploading) return
    setUploading(true)
    setError(null)
    const errors: string[] = []
    const added: FileMetadata[] = []
    const nextUrls: Record<string, string> = {}

    try {
      for (const file of Array.from(selected)) {
        if (!isSupportedFile(file)) {
          errors.push(`"${file.name}" is not a supported file type.`)
          continue
        }
        if (file.size > MAX_FILE_SIZE_BYTES) {
          errors.push(`"${file.name}" exceeds the 25 MB local limit.`)
          continue
        }
        const preview = await services.fileStorage.createPreview(file)
        if (!preview.ok) {
          errors.push(`Could not prepare "${file.name}": ${preview.error.message}`)
          continue
        }
        const saved = await services.fileMetadata.createFileMetadata({
          name: preview.data.metadata.name,
          mimeType: preview.data.metadata.mimeType,
          sizeBytes: preview.data.metadata.sizeBytes,
          createdAt: preview.data.metadata.createdAt,
        })
        if (!saved.ok) {
          await services.fileStorage.deletePreview(preview.data.url)
          errors.push(`Could not save metadata for "${file.name}": ${saved.error.message}`)
          continue
        }
        previewUrlsRef.current.set(saved.data.id, preview.data.url)
        nextUrls[saved.data.id] = preview.data.url
        added.push(saved.data)
      }

      if (added.length > 0) {
        setFiles((current) => [...added, ...current])
        setPreviewUrls((current) => ({ ...current, ...nextUrls }))
      }
      if (errors.length > 0) setError(errors.join(' '))
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Files could not be added.')
    } finally {
      setUploading(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return
    setDeleting(true)
    setError(null)
    try {
      const result = await services.fileMetadata.deleteFileMetadata(deleteTarget.id)
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      const url = previewUrlsRef.current.get(deleteTarget.id)
      if (url) {
        await services.fileStorage.deletePreview(url)
        previewUrlsRef.current.delete(deleteTarget.id)
      }
      setFiles((current) => current.filter((item) => item.id !== result.data))
      setPreviewUrls((current) => {
        const next = { ...current }
        delete next[deleteTarget.id]
        return next
      })
      setDeleteTarget(null)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'File could not be deleted.')
    } finally {
      setDeleting(false)
    }
  }

  const visible = useMemo(() => {
    const query = search.trim().toLowerCase()
    return files.filter((file) => !query || `${file.name} ${file.mimeType}`.toLowerCase().includes(query))
  }, [files, search])

  const imageCount = files.filter((file) => file.mimeType.toLowerCase().startsWith('image/')).length
  const summaries = [
    { label: 'All files', count: files.length, icon: FileText, detail: 'Metadata saved locally' },
    { label: 'Images', count: imageCount, icon: Image, detail: 'Image files' },
    { label: 'Other files', count: files.length - imageCount, icon: FileText, detail: 'Documents and other formats' },
  ]

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Workspace library"
        title="Files"
        description="Local metadata storage · remote cloud upload is not configured. Previews remain available for the current session."
        actions={
          <button
            type="button"
            disabled={uploading}
            onClick={() => inputRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-4 text-sm font-semibold text-white shadow-sm shadow-blue-100 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:opacity-50"
          >
            <Upload size={16} /> {uploading ? 'Adding…' : 'Upload file'}
          </button>
        }
      />
      <input ref={inputRef} type="file" multiple className="hidden" onChange={(event) => void handleFiles(event.target.files)} />

      {loadError && (
        <div role="alert" className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <span>{loadError}</span>
          <button type="button" onClick={() => void retryLoad()} className="font-semibold underline">Retry loading</button>
        </div>
      )}
      {error && <p role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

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
        {loading ? (
          <p role="status" className="px-5 py-10 text-center text-sm text-slate-500">Loading files…</p>
        ) : loadError ? null : visible.length > 0 ? visible.map((file) => {
          const isImage = file.mimeType.toLowerCase().startsWith('image/')
          const Icon = isImage ? Image : FileText
          const url = previewUrls[file.id]
          return (
            <div key={file.id} className="group flex min-w-0 items-center gap-3 border-b border-slate-100 px-4 py-3.5 transition-colors last:border-0 hover:bg-slate-50/70 sm:gap-4 sm:px-5">
              <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${isImage ? 'bg-violet-50 text-violet-600' : 'bg-blue-50 text-blue-600'}`}><Icon size={17} /></span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold text-slate-800">{file.name}</p>
                <p className="mt-1 truncate text-xs text-slate-400">
                  {file.mimeType} <span aria-hidden="true">·</span> {formatFileSize(file.sizeBytes)}
                  {!url && <span className="ml-1.5 text-amber-600">· Session preview expired</span>}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                {url && (
                  <>
                    <button type="button" onClick={() => window.open(url, '_blank', 'noopener,noreferrer')} aria-label={`Preview ${file.name}`} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3 text-xs font-semibold text-slate-600 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100">
                      <ExternalLink size={13} /> Preview
                    </button>
                    <a href={url} download={file.name} aria-label={`Download ${file.name}`} className="grid h-9 w-9 place-items-center rounded-lg border border-slate-200 text-slate-500 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700">
                      <Download size={14} />
                    </a>
                  </>
                )}
                <button type="button" onClick={() => setDeleteTarget(file)} className="grid h-9 w-9 place-items-center rounded-lg text-slate-400 transition hover:bg-red-50 hover:text-red-600 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-red-100" aria-label={`Delete ${file.name}`}><Trash2 size={15} /></button>
              </div>
            </div>
          )
        }) : (
          <div className="grid min-h-56 place-items-center px-6 py-12 text-center">
            <div>
              <span className="mx-auto grid h-11 w-11 place-items-center rounded-xl bg-slate-100 text-slate-500"><Upload size={18} /></span>
              <h3 className="mt-3 text-sm font-semibold text-slate-800">{files.length === 0 ? 'No files yet' : 'No matching files'}</h3>
              <p className="mt-1 text-sm text-slate-500">{files.length === 0 ? 'Upload a supported file (up to 25 MB) to keep track of it locally.' : 'Try another file name or clear your search.'}</p>
            </div>
          </div>
        )}
      </section>
      <p className="mt-3 text-right text-xs text-slate-400">{visible.length} of {files.length} files</p>

      {deleteTarget && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/30 p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="delete-file-title" className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <h2 id="delete-file-title" className="text-base font-bold text-slate-950">Delete file?</h2>
            <p className="mt-2 text-sm text-slate-600">“{deleteTarget.name}” will be removed from your local library.</p>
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
