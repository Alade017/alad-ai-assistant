export interface Task {
  id: string
  title: string
  category: string
  priority: 'Low' | 'Medium' | 'High'
  dueDate: string
  completed: boolean
}

export interface Reminder {
  id: string
  title: string
  date: string
  time: string
  repeat: 'None' | 'Daily' | 'Weekly' | 'Monthly'
  completed: boolean
}

export interface Note {
  id: string
  title: string
  content: string
  category: string
  tags: string[]
  pinned: boolean
  updatedAt: string
}

export const MEMORY_CATEGORIES = [
  'Personal preferences',
  'Professional information',
  'Projects',
  'Important instructions',
  'Frequently used information',
  'General knowledge',
] as const

export type MemoryCategory = typeof MEMORY_CATEGORIES[number]
export type MemorySource = 'User' | 'Assistant' | 'Imported'

export interface Memory {
  id: string
  title: string
  content: string
  category: MemoryCategory
  source: MemorySource
  sourceReference?: string
  createdAt: string
  updatedAt: string
}

export type NewMemory = Omit<Memory, 'id' | 'createdAt' | 'updatedAt'>

export function isMemoryCategory(value: unknown): value is MemoryCategory {
  return typeof value === 'string' && MEMORY_CATEGORIES.some((category) => category === value)
}

export function isMemory(value: unknown): value is Memory {
  if (typeof value !== 'object' || value === null) return false
  const record = value as Partial<Memory>
  return typeof record.id === 'string'
    && record.id.trim().length > 0
    && typeof record.title === 'string'
    && record.title.trim().length > 0
    && typeof record.content === 'string'
    && record.content.trim().length > 0
    && isMemoryCategory(record.category)
    && (record.source === 'User' || record.source === 'Assistant' || record.source === 'Imported')
    && (record.sourceReference === undefined || typeof record.sourceReference === 'string')
    && typeof record.createdAt === 'string'
    && Number.isFinite(Date.parse(record.createdAt))
    && typeof record.updatedAt === 'string'
    && Number.isFinite(Date.parse(record.updatedAt))
}

export function isMemoryArray(value: unknown): value is Memory[] {
  if (!Array.isArray(value) || !value.every(isMemory)) return false
  return new Set(value.map((memory) => memory.id)).size === value.length
}

export interface CalendarEvent {
  id: string
  title: string
  date: string
  time: string
  duration: string
  color: 'blue' | 'violet' | 'amber' | 'emerald'
}

export interface UserProfile {
  id: string
  displayName: string
  avatarUrl?: string
  timezone: string
  locale: string
}

export interface FileMetadata {
  id: string
  name: string
  mimeType: string
  sizeBytes: number
  createdAt: string
  storageKey?: string
}

export interface FileStorageObject {
  metadata: FileMetadata
  url: string
}

export interface ApplicationSettings {
  theme: 'Light' | 'Dark' | 'System'
  compactLayout: boolean
  simulatedNotifications: boolean
}

export interface AuthenticatedUser {
  id: string
  profile: UserProfile
}

export interface AuthSession {
  user: AuthenticatedUser | null
  status: 'anonymous' | 'authenticated' | 'loading'
}
