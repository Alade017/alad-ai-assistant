import { useState } from 'react'
import { getProfile } from '../data/profile'
import { services } from '../services/serviceRegistry'

export function Settings() {
  const [theme, setTheme] = useState('Light')
  const [compact, setCompact] = useState(false)
  const [notifications, setNotifications] = useState(true)
  const [profileName, setProfileName] = useState(getProfile().name === 'Guest' ? '' : getProfile().name)

  return (
    <div className="mx-auto max-w-3xl p-4 sm:p-6 lg:p-8">
      <h2 className="mb-6 text-xl font-bold text-slate-950">Settings</h2>
      <div className="space-y-4">
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-800">General</h3>
          <div className="mt-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-700">Appearance</p>
              <p className="mt-0.5 text-xs text-slate-400">Choose the application theme.</p>
            </div>
            <select
              value={theme}
              onChange={(event) => setTheme(event.target.value)}
              className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-700"
            >
              <option>Light</option>
              <option>System</option>
            </select>
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-800">Interface</h3>
          <div className="mt-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-700">Compact layout</p>
              <p className="mt-0.5 text-xs text-slate-400">Reduce spacing in task and list views.</p>
            </div>
            <button
              type="button"
              onClick={() => setCompact((value) => !value)}
              className={`h-6 w-11 rounded-full p-0.5 transition ${compact ? 'bg-blue-600' : 'bg-slate-200'}`}
              aria-label="Toggle compact layout"
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition ${compact ? 'translate-x-5' : ''}`}
              />
            </button>
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-800">Notifications</h3>
          <div className="mt-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-medium text-slate-700">Simulated reminders</p>
              <p className="mt-0.5 text-xs text-slate-400">Show local reminder notifications only.</p>
            </div>
            <button
              type="button"
              onClick={() => setNotifications((value) => !value)}
              className={`h-6 w-11 rounded-full p-0.5 transition ${notifications ? 'bg-blue-600' : 'bg-slate-200'}`}
              aria-label="Toggle notifications"
            >
              <span
                className={`block h-5 w-5 rounded-full bg-white shadow-sm transition ${notifications ? 'translate-x-5' : ''}`}
              />
            </button>
          </div>
        </section>
        <section className="mb-4 rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-800">Profile</h3>
          <div className="mt-4 flex flex-col gap-2 sm:flex-row sm:items-end">
            <label className="flex-1 text-xs font-semibold text-slate-600">
              Display name
              <input
                value={profileName}
                onChange={(event) => setProfileName(event.target.value)}
                placeholder="Enter your name"
                className="mt-2 h-10 w-full rounded-lg border border-slate-200 px-3 text-sm font-normal text-slate-800 outline-none focus:border-blue-300"
              />
            </label>
            <button
              type="button"
              onClick={async () => {
                const name = profileName.trim()
                await services.profile.updateProfile({
                  id: 'local-user',
                  displayName: name || 'Guest',
                  timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
                  locale: navigator.language || 'en',
                })
              }}
              className="h-10 rounded-lg bg-blue-600 px-4 text-xs font-semibold text-white"
            >
              Save profile
            </button>
          </div>
        </section>
        <section className="rounded-2xl border border-slate-200 bg-white p-5">
          <h3 className="text-sm font-bold text-slate-800">Privacy</h3>
          <p className="mt-2 text-xs leading-5 text-slate-500">
            Do not enter sensitive information into local demo storage. Frontend settings and content remain in this browser until cleared.
          </p>
        </section>
      </div>
    </div>
  )
}
