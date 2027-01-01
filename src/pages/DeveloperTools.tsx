import { useCallback, useEffect, useState } from 'react'
import { Check, Copy, Database, RefreshCw, Server, ShieldCheck } from 'lucide-react'
import { environment } from '../config/environment'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'

interface DiagnosticSnapshot {
  timestamp: string
  tasksCount: number | string
  remindersCount: number | string
  notesCount: number | string
  calendarCount: number | string
  filesCount: number | string
  memoriesCount: number | string
  conversationsCount: number | string
  storageAvailable: boolean
  timezone: string
  locale: string
}

function checkStorageAvailable() {
  try {
    const key = '__alad_diag__'
    window.localStorage.setItem(key, '1')
    window.localStorage.removeItem(key)
    return true
  } catch {
    return false
  }
}

export function DeveloperTools() {
  const [snapshot, setSnapshot] = useState<DiagnosticSnapshot | null>(null)
  const [loading, setLoading] = useState(true)
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const collectDiagnostics = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [tasks, reminders, notes, calendar, files, memories, conversations] = await Promise.all([
        services.tasks.getTasks(),
        services.reminders.getReminders(),
        services.notes.getNotes(),
        services.calendar.getEvents(),
        services.fileMetadata.getFiles(),
        services.memory.getMemories(),
        services.conversations.getConversations(),
      ])

      setSnapshot({
        timestamp: new Date().toISOString(),
        tasksCount: tasks.ok ? tasks.data.length : `Error (${tasks.error.code})`,
        remindersCount: reminders.ok ? reminders.data.length : `Error (${reminders.error.code})`,
        notesCount: notes.ok ? notes.data.length : `Error (${notes.error.code})`,
        calendarCount: calendar.ok ? calendar.data.length : `Error (${calendar.error.code})`,
        filesCount: files.ok ? files.data.length : `Error (${files.error.code})`,
        memoriesCount: memories.ok ? memories.data.length : `Error (${memories.error.code})`,
        conversationsCount: conversations.ok ? conversations.data.length : `Error (${conversations.error.code})`,
        storageAvailable: checkStorageAvailable(),
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unavailable',
        locale: navigator.language || 'Unavailable',
      })
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Diagnostics could not be collected.')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    let active = true
    Promise.all([
      services.tasks.getTasks(),
      services.reminders.getReminders(),
      services.notes.getNotes(),
      services.calendar.getEvents(),
      services.fileMetadata.getFiles(),
      services.memory.getMemories(),
      services.conversations.getConversations(),
    ])
      .then(([tasks, reminders, notes, calendar, files, memories, conversations]) => {
        if (!active) return
        setSnapshot({
          timestamp: new Date().toISOString(),
          tasksCount: tasks.ok ? tasks.data.length : `Error (${tasks.error.code})`,
          remindersCount: reminders.ok ? reminders.data.length : `Error (${reminders.error.code})`,
          notesCount: notes.ok ? notes.data.length : `Error (${notes.error.code})`,
          calendarCount: calendar.ok ? calendar.data.length : `Error (${calendar.error.code})`,
          filesCount: files.ok ? files.data.length : `Error (${files.error.code})`,
          memoriesCount: memories.ok ? memories.data.length : `Error (${memories.error.code})`,
          conversationsCount: conversations.ok ? conversations.data.length : `Error (${conversations.error.code})`,
          storageAvailable: checkStorageAvailable(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Unavailable',
          locale: navigator.language || 'Unavailable',
        })
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Diagnostics could not be collected.')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => { active = false }
  }, [])

  const copyReport = async () => {
    if (!snapshot) return
    const report = {
      app: 'ALAD',
      mode: environment.isMockMode ? 'local-mock' : 'configured-backend',
      apiEndpointConfigured: Boolean(environment.apiBaseUrl),
      storageAvailable: snapshot.storageAvailable,
      timezone: snapshot.timezone,
      locale: snapshot.locale,
      records: {
        conversations: snapshot.conversationsCount,
        tasks: snapshot.tasksCount,
        reminders: snapshot.remindersCount,
        notes: snapshot.notesCount,
        calendarEvents: snapshot.calendarCount,
        fileMetadata: snapshot.filesCount,
        memories: snapshot.memoriesCount,
      },
      generatedAt: snapshot.timestamp,
    }
    try {
      await navigator.clipboard.writeText(JSON.stringify(report, null, 2))
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setError('Could not copy report to clipboard.')
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6 sm:px-6 lg:px-8">
      <PageHeader
        eyebrow="Diagnostics"
        title="Developer Tools"
        description="Inspect runtime mode, local storage health, and service record counts without exposing private content or secrets."
        actions={
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => void collectDiagnostics()} disabled={loading} className="inline-flex h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50">
              <RefreshCw size={14} className={loading ? 'animate-spin' : ''} /> Refresh
            </button>
            <button type="button" onClick={() => void copyReport()} disabled={!snapshot} className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-3.5 text-xs font-semibold text-white shadow-sm shadow-blue-100 transition hover:bg-blue-700 disabled:opacity-50">
              {copied ? <Check size={14} /> : <Copy size={14} />} {copied ? 'Copied' : 'Copy report'}
            </button>
          </div>
        }
      />

      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      <section aria-label="Environment status" className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Runtime mode</span>
            <Server size={16} className="text-blue-600" />
          </div>
          <p className="mt-3 text-lg font-bold text-slate-950">{environment.isMockMode ? 'Local mock mode' : 'Backend mode'}</p>
          <p className="mt-1 text-xs text-slate-500">AI responses and persistence run locally in this browser.</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">API endpoint</span>
            <ShieldCheck size={16} className="text-blue-600" />
          </div>
          <p className="mt-3 text-lg font-bold text-slate-950">{environment.apiBaseUrl ? 'Configured' : 'Not configured'}</p>
          <p className="mt-1 text-xs text-slate-500">Credentials and endpoint URLs are intentionally redacted.</p>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-400">Browser storage</span>
            <Database size={16} className="text-blue-600" />
          </div>
          <p className="mt-3 text-lg font-bold text-slate-950">{snapshot ? (snapshot.storageAvailable ? 'Available' : 'Unavailable') : 'Checking…'}</p>
          <p className="mt-1 text-xs text-slate-500">{snapshot ? `${snapshot.timezone} · ${snapshot.locale}` : 'Inspecting local environment…'}</p>
        </div>
      </section>

      <section aria-label="Service record counts" className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-100 px-5 py-4">
          <h3 className="text-sm font-bold text-slate-900">Module service health</h3>
          <p className="mt-0.5 text-xs text-slate-500">Read-only record counts reported by each active service boundary.</p>
        </div>
        {loading ? (
          <p role="status" className="px-5 py-10 text-center text-sm text-slate-500">Collecting diagnostics…</p>
        ) : snapshot && (
          <div className="divide-y divide-slate-100">
            {[
              ['Conversations', snapshot.conversationsCount],
              ['Tasks', snapshot.tasksCount],
              ['Reminders', snapshot.remindersCount],
              ['Notes', snapshot.notesCount],
              ['Calendar events', snapshot.calendarCount],
              ['File metadata records', snapshot.filesCount],
              ['Memory records', snapshot.memoriesCount],
            ].map(([label, value]) => (
              <div key={String(label)} className="flex items-center justify-between px-5 py-3.5 text-sm">
                <span className="font-medium text-slate-700">{label}</span>
                <span className={`font-mono text-xs font-semibold ${typeof value === 'number' ? 'text-emerald-700' : 'text-red-600'}`}>
                  {value}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}
