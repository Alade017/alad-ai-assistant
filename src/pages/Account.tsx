import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight, Check, Settings2, ShieldCheck, UserRound } from 'lucide-react'
import type { UserProfile } from '../types/domain'
import { services } from '../services/serviceRegistry'
import { PageHeader } from '../components/layout/PageHeader'
import { getProfile } from '../data/profile'

export function Account() {
  const [profile, setProfile] = useState<UserProfile | null>(null)
  const [displayName, setDisplayName] = useState(getProfile().name === 'Guest' ? '' : getProfile().name)
  const [isGuest, setIsGuest] = useState(true)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [feedback, setFeedback] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    Promise.all([services.profile.getProfile(), services.auth.getSession()])
      .then(([profileResult, sessionResult]) => {
        if (!active) return
        if (profileResult.ok) {
          setProfile(profileResult.data)
          setDisplayName(profileResult.data?.displayName ?? '')
        } else setError(profileResult.error.message)
        if (sessionResult.ok) setIsGuest(sessionResult.data.status !== 'authenticated')
        else setError(sessionResult.error.message)
      })
      .catch((cause: unknown) => {
        if (active) setError(cause instanceof Error ? cause.message : 'Account details could not be loaded.')
      })
      .finally(() => { if (active) setLoading(false) })
    return () => { active = false }
  }, [])

  const saveProfile = async () => {
    const name = displayName.trim()
    if (!name) {
      setError('Enter a display name before saving.')
      setFeedback(null)
      return
    }
    setSaving(true)
    setError(null)
    setFeedback(null)
    try {
      const nextProfile: UserProfile = {
        id: profile?.id ?? 'local-user',
        displayName: name,
        avatarUrl: profile?.avatarUrl,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC',
        locale: typeof navigator === 'undefined' ? 'en' : navigator.language || 'en',
      }
      const result = await services.profile.updateProfile(nextProfile)
      if (result.ok) {
        setProfile(result.data)
        setDisplayName(result.data.displayName)
        setFeedback('Your profile has been saved on this device.')
        window.dispatchEvent(new CustomEvent('alad:profile-updated', { detail: result.data }))
      } else setError(result.error.message)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Your profile could not be saved.')
    } finally {
      setSaving(false)
    }
  }

  const name = profile?.displayName?.trim() || 'Guest'
  const initials = name === 'Guest' ? 'G' : name.split(/\\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase()

  return (
    <div className="alad-secondary-page alad-account-page mx-auto space-y-7 p-4 sm:p-6 lg:p-8">
      <PageHeader eyebrow="Personal workspace" title="Account" description="Manage the profile details attached to this ALAD workspace." />
      {loading ? <div className="alad-settings-loading" role="status">Loading account details…</div> : (
        <div className="alad-account-grid">
          <section className="alad-account-card">
            <div className="alad-account-identity">
              <span className="alad-account-avatar">{initials}</span>
              <div><h3>{name}</h3><p>{isGuest ? 'Guest workspace' : 'Workspace profile'}</p></div>
            </div>
            <span className="alad-account-status">{isGuest ? 'Using ALAD as a guest' : 'Profile available'}</span>
            <form className="alad-account-form" onSubmit={(event) => { event.preventDefault(); void saveProfile() }}>
              <label htmlFor="alad-account-display-name">Display name</label>
              <input id="alad-account-display-name" value={displayName} onChange={(event) => setDisplayName(event.target.value)} maxLength={60} placeholder="Enter your name" />
              <button type="submit" disabled={saving || !displayName.trim()}>{saving ? 'Saving…' : <><Check size={15} /> Save profile</>}</button>
            </form>
            {(feedback || error) && <p role={error ? 'alert' : 'status'} className={`alad-account-notice ${error ? 'is-error' : ''}`}>{error ?? feedback}</p>}
          </section>

          <section className="alad-account-card">
            <div className="alad-account-identity"><span className="alad-account-avatar"><ShieldCheck size={22} /></span><div><h3>Account access</h3><p>Current workspace access level</p></div></div>
            <div className="alad-account-detail"><span>Access mode</span><strong>{isGuest ? 'Guest / local' : 'Profile session'}</strong></div>
            <div className="alad-account-detail"><span>Profile storage</span><strong>This browser</strong></div>
            <div className="alad-account-unavailable">Email sign-in, password management, account recovery, and cross-device sync are not connected in this build. Your guest profile is stored locally in this browser.</div>
          </section>

          <section className="alad-account-card">
            <div className="alad-account-identity"><span className="alad-account-avatar"><Settings2 size={21} /></span><div><h3>Workspace preferences</h3><p>Appearance and workspace behavior</p></div></div>
            <p>Change the visual theme, compact layout, and available reminder preferences.</p>
            <Link className="alad-account-link mt-5" to="/settings">Open settings <ArrowUpRight size={14} /></Link>
          </section>

          <section className="alad-account-card">
            <div className="alad-account-identity"><span className="alad-account-avatar"><UserRound size={21} /></span><div><h3>Personal information</h3><p>Details used by this local workspace</p></div></div>
            <div className="alad-account-detail"><span>Time zone</span><strong>{profile?.timezone || Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'}</strong></div>
            <div className="alad-account-detail"><span>Language</span><strong>{profile?.locale || (typeof navigator === 'undefined' ? 'en' : navigator.language)}</strong></div>
          </section>
        </div>
      )}
    </div>
  )
}
