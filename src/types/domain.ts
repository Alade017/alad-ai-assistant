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

export type MemoryCategory =
  | 'Personal preferences'
  | 'Professional information'
  | 'Projects'
  | 'Important instructions'
  | 'Frequently used information'
  | 'General knowledge'

export interface Memory {
  id: string
  title: string
  content: string
  category: MemoryCategory
  source: 'User' | 'Assistant' | 'Imported'
  sourceReference?: string
  createdAt: string
  updatedAt: string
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
