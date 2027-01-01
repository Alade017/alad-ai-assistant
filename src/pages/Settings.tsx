import { useEffect, useState } from 'react'
import type { ApplicationSettings } from '../types/domain'
import { getProfile } from '../data/profile'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'

const defaultSettings: ApplicationSettings = {
  theme: 'Light',
  compactLayout: false,
  simulatedNotifications: true,
}

export function Settings() {
  const [settings, setSettings] = useState<ApplicationSettings>(defaultSettings)
  const [profileName, setProfileName] = useState(getProfile().name === 'Guest' ? '' : getProfile().name)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)

  useEffect(() => {
    let active = true
    services.settings.getSettings().then((result) => {
      if (active && result.ok) setSettings(result.data)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.compact = String(settings.compactLayout)
    document.documentElement.style.colorScheme = settings.theme === 'System' ? 'light dark' : 'light'
    return () => {
      delete document.documentElement.dataset.compact
      document.documentElement.style.removeProperty('color-scheme')
    }
  }, [settings.compactLayout, settings.theme])

  const updateSettings = async (patch: Partial<ApplicationSettings>) => {
    const updated = { ...settings, ...patch }
    setSettings(updated)
    setFeedback(null)
    setError(null)
    const result = await services.settings.updateSettings(updated)
    if (result.ok) setFeedback('Preferences saved on this device.')
    else setError(result.error.message)
  }

  const saveProfile = async () => {
    setSavingProfile(true)
    setFeedback(null)
    setError(null)
    try {
      const name = profileName.trim()
      const result = await services.profile.updateProfile({
        id: 'local-user',
        displayName: name || 'Guest',
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        locale: navigator.language || 'en',
      })
      if (result.ok) setFeedback('Profile saved on this device.')
      else setError(result.error.message)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Profile could not be saved.')
    } finally {
      setSavingProfile(false)
    }
  }

  return (
    <div className="alad-secondary-page alad-settings-page mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Workspace preferences" title="Settings" description="Manage the appearance and preferences of your ALAD workspace." />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="alad-settings-card rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-sm font-bold text-slate-900">General</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">Choose how your workspace looks.</p>
          </div>
          <div className="flex flex-col gap-3 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-slate-700">Appearance</p>
              <p className="mt-1 text-xs text-slate-400">Use light controls or follow your system color scheme.</p>
            </div>
            <select
              value={settings.theme}
              onChange={(event) => void updateSettings({ theme: event.target.value as ApplicationSettings['theme'] })}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 shadow-sm outline-none transition hover:border-slate-300 focus:border-blue-400 focus:ring-4 focus:ring-blue-100 sm:w-36"
            >
              <option>Light</option>
              <option>System</option>
            </select>
          </div>
        </section>

        <section className="alad-settings-card rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-sm font-bold text-slate-900">Interface</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">Adjust the density of workspace layouts.</p>
          </div>
          <div className="flex items-center justify-between gap-4 pt-4">
            <div>
              <p className="text-sm font-semibold text-slate-700">Compact layout</p>
              <p className="mt-1 text-xs leading-5 text-slate-400">Reduce spacing in task and list views.</p>
            </div>
            <button
              type="button"
              onClick={() => void updateSettings({ compactLayout: !settings.compactLayout })}
              className={`relative h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 focus-visible:ring-offset-2 ${settings.compactLayout ? 'bg-blue-600' : 'bg-slate-200'}`}
              aria-label="Toggle compact layout"
              aria-pressed={settings.compactLayout}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${settings.compactLayout ? 'translate-x-5' : 'translate-x-0'}`}
              />
            </button>
          </div>
        </section>

        <section className="alad-settings-card rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-sm font-bold text-slate-900">Notifications</h3>
              <p className="mt-1 text-xs leading-5 text-slate-500">Choose whether this prototype may show simulated reminders.</p>
          </div>
          <div className="flex items-center justify-between gap-4 pt-4">
            <div>
              <p className="text-sm font-semibold text-slate-700">Simulated reminders</p>
              <p className="mt-1 text-xs leading-5 text-slate-400">Preference is saved locally; reminders do not trigger notifications yet.</p>
            </div>
            <button
              type="button"
              onClick={() => void updateSettings({ simulatedNotifications: !settings.simulatedNotifications })}
              className={`relative h-6 w-11 shrink-0 rounded-full p-0.5 transition-colors focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 focus-visible:ring-offset-2 ${settings.simulatedNotifications ? 'bg-blue-600' : 'bg-slate-200'}`}
              aria-label="Toggle notifications"
              aria-pressed={settings.simulatedNotifications}
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition-transform ${settings.simulatedNotifications ? 'translate-x-5' : 'translate-x-0'}`}
              />
            </button>
          </div>
        </section>

        <section className="alad-settings-card rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm transition-shadow hover:shadow-md sm:p-6">
          <div className="border-b border-slate-100 pb-4">
            <h3 className="text-sm font-bold text-slate-900">Profile</h3>
            <p className="mt-1 text-xs leading-5 text-slate-500">Update the name shown in your workspace.</p>
          </div>
          <div className="flex flex-col gap-3 pt-4">
            <label className="text-xs font-semibold text-slate-600">
              Display name
              <input
                value={profileName}
                onChange={(event) => setProfileName(event.target.value)}
                placeholder="Enter your name"
                className="mt-2 h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm font-normal text-slate-800 outline-none transition placeholder:text-slate-400 hover:border-slate-300 focus:border-blue-400 focus:ring-4 focus:ring-blue-100"
              />
            </label>
            <button
              type="button"
              onClick={() => void saveProfile()}
              disabled={savingProfile}
              className="h-10 w-full rounded-xl bg-blue-600 px-4 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-blue-100 disabled:cursor-wait disabled:opacity-60 sm:w-auto sm:self-end"
            >
              {savingProfile ? 'Saving…' : 'Save profile'}
            </button>
          </div>
        </section>

        <section className="alad-settings-privacy rounded-2xl border border-slate-200 bg-slate-50/80 p-5 sm:col-span-2 sm:p-6">
          <h3 className="text-sm font-bold text-slate-800">Privacy</h3>
          <p className="mt-2 max-w-3xl text-xs leading-6 text-slate-500">
            Do not enter sensitive information into local demo storage. Frontend settings and content remain in this browser until cleared.
          </p>
        </section>
      </div>
      {(feedback || error) && <p role={error ? 'alert' : 'status'} className={`text-sm ${error ? 'text-red-700' : 'text-emerald-700'}`}>{error ?? feedback}</p>}
    </div>
  )
}
