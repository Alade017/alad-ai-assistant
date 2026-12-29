import type { UserProfile } from '../types/domain'
import { LocalStorageRepository } from '../services/localStorageRepository'

export interface ProfileData {
  name: string
}

const profileRepository = new LocalStorageRepository<UserProfile | null>('alad.user.profile')

export function getProfile(): ProfileData {
  const profile = profileRepository.read({ fallback: null, expectedVersion: 1 })
  return { name: profile?.displayName?.trim() || 'Guest' }
}

export function getGreeting(date = new Date()) {
  const hour = date.getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 18) return 'Good afternoon'
  return 'Good evening'
}
