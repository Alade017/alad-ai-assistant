import { useEffect, useState } from 'react'
import type { ApplicationSettings } from '../types/domain'
import { getProfile } from '../data/profile'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'
import { Check, Monitor, Moon, RotateCcw, Sun } from 'lucide-react'

const defaultSettings: ApplicationSettings = {
  theme: 'Light',
  compactLayout: false,
  simulatedNotifications: true,
}

const themeOptions = [
  { value: 'Light', label: 'Light', description: 'A bright, clean workspace.', icon: Sun },
  { value: 'Dark', label: 'Dark', description: 'A calmer workspace in low light.', icon: Moon },
  { value: 'System', label: 'System', description: 'Follow your device appearance.', icon: Monitor },
] as const

export function Settings() {
  const profile = getProfile()
  const [settings, setSettings] = useState<ApplicationSettings>(defaultSettings)
  const [profileName, setProfileName] = useState(profile.name === 'Guest' ? '' : profile.name)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [savingProfile, setSavingProfile] = useState(false)
  const [savingSettings, setSavingSettings] = useState(false)
  const [settingsReady, setSettingsReady] = useState(false)

  useEffect(() => {
    let active = true
    services.settings.getSettings().then((result) => {
      if (!active) return
      if (result.ok) setSettings(result.data)
      else setError(result.error.message)
      setSettingsReady(true)
    }).catch((cause: unknown) => {
      if (!active) return
      setError(cause instanceof Error ? cause.message : 'Settings could not be loaded.')
      setSettingsReady(true)
    })
    return () => { active = false }
  }, [])

  useEffect(() => {
    const root = document.documentElement
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const applyTheme = () => {
      const resolvedTheme = settings.theme === 'System'
        ? (media.matches ? 'dark' : 'light')
        : settings.theme.toLowerCase()
      root.dataset.theme = resolvedTheme
      root.style.colorScheme = resolvedTheme
    }
    applyTheme()
    if (settings.theme === 'System') media.addEventListener('change', applyTheme)
    return () => {
      media.removeEventListener('change', applyTheme)
      delete root.dataset.theme
      root.style.removeProperty('color-scheme')
    }
  }, [settings.theme])

  useEffect(() => {
    document.documentElement.dataset.compact = String(settings.compactLayout)
    return () => { delete document.documentElement.dataset.compact }
  }, [settings.compactLayout])

  const updateSettings = async (patch: Partial<ApplicationSettings>) => {
    if (savingSettings) return
    const previous = settings
    const updated = { ...previous, ...patch }
    setSettings(updated)
    setSavingSettings(true)
    setFeedback(null)
    setError(null)
    try {
      const result = await services.settings.updateSettings(updated)
      if (result.ok) setFeedback('Your preferences have been saved on this device.')
      else {
        setSettings(previous)
        setError(result.error.message)
      }
    } catch (cause) {
      setSettings(previous)
      setError(cause instanceof Error ? cause.message : 'Preferences could not be saved.')
    } finally {
      setSavingSettings(false)
    }
  }

  const resetSettings = async () => {
    await updateSettings(defaultSettings)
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

  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'
  const language = typeof navigator === 'undefined' ? 'en' : navigator.language || 'en'

  return (
    <div className="alad-secondary-page alad-settings-page mx-auto space-y-7 p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Workspace preferences" title="Settings" description="Shape your workspace, manage your profile, and control how ALAD behaves on this device." />

      <section className="alad-settings-overview" aria-label="Settings overview">
        <div className="alad-settings-overview-copy">
          <span className="alad-settings-overview-icon"><Monitor size={18} /></span>
          <div>
            <p className="alad-settings-overview-title">Your workspace, your rules.</p>
            <p className="alad-settings-overview-description">Preferences are stored locally in this browser.</p>
          </div>
        </div>
        <span className="alad-settings-device-status"><span /> Device settings</span>
      </section>

      {!settingsReady ? (
        <div className="alad-settings-loading" role="status" aria-live="polite">Loading your preferences…</div>
      ) : (
        <div className="alad-settings-grid">
          <section className="alad-settings-card alad-settings-theme-card">
            <div className="alad-settings-section-heading">
              <span className="alad-settings-section-icon"><Sun size={17} /></span>
              <div><h2>Appearance</h2><p>Choose the visual mode for your workspace.</p></div>
            </div>
            <div className="alad-settings-theme-options" role="group" aria-label="Appearance theme">
              {themeOptions.map(({ value, label, description, icon: Icon }) => (
                <button
                  key={value}
                  type="button"
                  className="alad-settings-theme-option"
                  aria-pressed={settings.theme === value}
                  disabled={savingSettings}
                  onClick={() => void updateSettings({ theme: value })}
                >
                  <span className="alad-settings-theme-icon"><Icon size={17} /></span>
                  <span className="alad-settings-theme-copy"><strong>{label}</strong><small>{description}</small></span>
                  <span className="alad-settings-theme-check">{settings.theme === value && <Check size={14} />}</span>
                </button>
              ))}
            </div>
          </section>

          <section className="alad-settings-card">
            <div className="alad-settings-section-heading">
              <span className="alad-settings-section-icon"><Monitor size={17} /></span>
              <div><h2>Workspace layout</h2><p>Fine-tune how much information fits on screen.</p></div>
            </div>
            <div className="alad-settings-preference-row">
              <div><strong>Compact layout</strong><p>Reduce spacing in supported task and list views.</p></div>
              <button type="button" role="switch" aria-checked={settings.compactLayout} aria-label="Compact layout" disabled={savingSettings} onClick={() => void updateSettings({ compactLayout: !settings.compactLayout })} className={`alad-settings-switch ${settings.compactLayout ? 'is-on' : ''}`}><span /></button>
            </div>
          </section>

          <section className="alad-settings-card">
            <div className="alad-settings-section-heading">
              <span className="alad-settings-section-icon"><Check size={17} /></span>
              <div><h2>Reminders</h2><p>Control the reminder preference available in this prototype.</p></div>
            </div>
            <div className="alad-settings-preference-row">
              <div><strong>Reminder preference</strong><p>Keep simulated reminder indicators enabled in the workspace.</p></div>
              <button type="button" role="switch" aria-checked={settings.simulatedNotifications} aria-label="Simulated reminders" disabled={savingSettings} onClick={() => void updateSettings({ simulatedNotifications: !settings.simulatedNotifications })} className={`alad-settings-switch ${settings.simulatedNotifications ? 'is-on' : ''}`}><span /></button>
            </div>
            <p className="alad-settings-note">This preference does not enable browser push notifications or background alerts.</p>
          </section>

          <section className="alad-settings-card">
            <div className="alad-settings-section-heading">
              <span className="alad-settings-section-icon"><span className="alad-settings-avatar">{profileName.trim().charAt(0).toUpperCase() || 'G'}</span></span>
              <div><h2>Profile</h2><p>Update the name displayed across your workspace.</p></div>
            </div>
            <label className="alad-settings-field-label" htmlFor="alad-profile-name">Display name</label>
            <input id="alad-profile-name" value={profileName} onChange={(event) => setProfileName(event.target.value)} maxLength={60} placeholder="Enter your name" className="alad-settings-profile-input" />
            <div className="alad-settings-profile-footer">
              <span>Up to 60 characters</span>
              <button type="button" onClick={() => void saveProfile()} disabled={savingProfile} className="alad-settings-primary-button">{savingProfile ? 'Saving…' : 'Save profile'}</button>
            </div>
          </section>

          <section className="alad-settings-card alad-settings-details-card">
            <div className="alad-settings-section-heading">
              <span className="alad-settings-section-icon"><Monitor size={17} /></span>
              <div><h2>Regional preferences</h2><p>Values detected from your current device.</p></div>
            </div>
            <div className="alad-settings-detail-list">
              <div><span>Time zone</span><strong>{timezone}</strong></div>
              <div><span>Language</span><strong>{language}</strong></div>
            </div>
            <p className="alad-settings-note">Date and time presentation follows your browser locale and time zone.</p>
          </section>

          <section className="alad-settings-card alad-settings-reset-card">
            <div><h2>Reset preferences</h2><p>Restore the default appearance, layout, and reminder preferences. Your notes, tasks, and profile will not be deleted.</p></div>
            <button type="button" disabled={savingSettings || (settings.theme === defaultSettings.theme && settings.compactLayout === defaultSettings.compactLayout && settings.simulatedNotifications === defaultSettings.simulatedNotifications)} onClick={() => void resetSettings()} className="alad-settings-reset-button"><RotateCcw size={14} /> Reset settings</button>
          </section>
        </div>
      )}

      {(feedback || error) && <p role={error ? 'alert' : 'status'} className={`alad-settings-feedback ${error ? 'is-error' : 'is-success'}`}>{error ?? feedback}</p>}
    </div>
  )
}
