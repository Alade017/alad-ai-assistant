export interface Task {
  id: string
  title: string
  category: string
  priority: 'Low' | 'Medium' | 'High'
  dueDate: string
  dueDateISO?: string | null
  scheduledTime?: string | null
  legacyDueDate?: string
  completed: boolean
  reminderIds?: string[]
  noteIds?: string[]
}

export interface Reminder {
  id: string
  title: string
  scheduledAt?: string | null
  timeZone?: string | null
  date: string
  time: string
  repeat: 'None' | 'Daily' | 'Weekly' | 'Monthly'
  completed: boolean
  taskId?: string
}

export interface Note {
  id: string
  title: string
  content: string
  category: string
  tags: string[]
  pinned: boolean
  updatedAt: string
  createdAt?: string
  updatedAtISO?: string
  legacyUpdatedAt?: string
  legacyCreatedAt?: string
  taskIds?: string[]
  calendarEventIds?: string[]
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
  startAt?: string | null
  endAt?: string | null
  allDay?: boolean | null
  timeZone?: string | null
  date: string
  time: string
  duration: string
  color: 'blue' | 'violet' | 'amber' | 'emerald'
  taskIds?: string[]
  noteIds?: string[]
}

export function isISODate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T00:00:00.000Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}

export function isISOTime(value: unknown): value is string {
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) return false
  return true
}

export function isRFC3339Timestamp(value: unknown): value is string {
  return typeof value === 'string'
    && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})$/.test(value)
    && Number.isFinite(Date.parse(value))
}

function isValidTimeZone(value: unknown): value is string {
  if (typeof value !== 'string' || !value.trim()) return false
  try {
    new Intl.DateTimeFormat('en', { timeZone: value })
    return true
  } catch {
    return false
  }
}

function isOptionalIdList(value: unknown): value is string[] | undefined {
  return value === undefined || (Array.isArray(value) && value.every((id) => typeof id === 'string' && id.trim().length > 0) && new Set(value).size === value.length)
}

export function isTask(value: unknown): value is Task {
  if (typeof value !== 'object' || value === null) return false
  const task = value as Partial<Task>
  return typeof task.id === 'string' && task.id.trim().length > 0
    && typeof task.title === 'string' && task.title.trim().length > 0
    && typeof task.category === 'string' && task.category.trim().length > 0
    && (task.priority === 'Low' || task.priority === 'Medium' || task.priority === 'High')
    && typeof task.dueDate === 'string'
    && (task.dueDateISO === undefined || task.dueDateISO === null || isISODate(task.dueDateISO))
    && (task.scheduledTime === undefined || task.scheduledTime === null || isISOTime(task.scheduledTime))
    && (task.legacyDueDate === undefined || typeof task.legacyDueDate === 'string')
    && typeof task.completed === 'boolean'
    && isOptionalIdList(task.reminderIds)
    && isOptionalIdList(task.noteIds)
}

export function isTaskArray(value: unknown): value is Task[] {
  return Array.isArray(value) && value.every(isTask) && new Set(value.map((item) => item.id)).size === value.length
}

export function isReminder(value: unknown): value is Reminder {
  if (typeof value !== 'object' || value === null) return false
  const reminder = value as Partial<Reminder>
  return typeof reminder.id === 'string' && reminder.id.trim().length > 0
    && typeof reminder.title === 'string' && reminder.title.trim().length > 0
    && (reminder.scheduledAt === undefined || reminder.scheduledAt === null || isRFC3339Timestamp(reminder.scheduledAt))
    && (reminder.timeZone === undefined || reminder.timeZone === null || isValidTimeZone(reminder.timeZone))
    && typeof reminder.date === 'string'
    && typeof reminder.time === 'string'
    && (reminder.repeat === 'None' || reminder.repeat === 'Daily' || reminder.repeat === 'Weekly' || reminder.repeat === 'Monthly')
    && typeof reminder.completed === 'boolean'
    && (reminder.taskId === undefined || (typeof reminder.taskId === 'string' && reminder.taskId.trim().length > 0))
}

export function isReminderArray(value: unknown): value is Reminder[] {
  return Array.isArray(value) && value.every(isReminder) && new Set(value.map((item) => item.id)).size === value.length
}

export function isNote(value: unknown): value is Note {
  if (typeof value !== 'object' || value === null) return false
  const note = value as Partial<Note>
  return typeof note.id === 'string' && note.id.trim().length > 0
    && typeof note.title === 'string' && note.title.trim().length > 0
    && typeof note.content === 'string'
    && typeof note.category === 'string' && note.category.trim().length > 0
    && Array.isArray(note.tags) && note.tags.every((tag) => typeof tag === 'string')
    && typeof note.pinned === 'boolean'
    && typeof note.updatedAt === 'string'
    && (note.createdAt === undefined || isRFC3339Timestamp(note.createdAt))
    && (note.updatedAtISO === undefined || isRFC3339Timestamp(note.updatedAtISO))
    && (note.legacyUpdatedAt === undefined || typeof note.legacyUpdatedAt === 'string')
    && (note.legacyCreatedAt === undefined || typeof note.legacyCreatedAt === 'string')
    && isOptionalIdList(note.taskIds)
    && isOptionalIdList(note.calendarEventIds)
}

export function isNoteArray(value: unknown): value is Note[] {
  return Array.isArray(value) && value.every(isNote) && new Set(value.map((item) => item.id)).size === value.length
}

export function isCalendarEvent(value: unknown): value is CalendarEvent {
  if (typeof value !== 'object' || value === null) return false
  const event = value as Partial<CalendarEvent>
  return typeof event.id === 'string' && event.id.trim().length > 0
    && typeof event.title === 'string' && event.title.trim().length > 0
    && (event.startAt === null || event.startAt === undefined || isRFC3339Timestamp(event.startAt))
    && (event.endAt === null || event.endAt === undefined || isRFC3339Timestamp(event.endAt))
    && (event.startAt == null || event.endAt == null || Date.parse(event.endAt) > Date.parse(event.startAt))
    && (event.allDay === undefined || event.allDay === null || typeof event.allDay === 'boolean')
    && (event.timeZone === null || event.timeZone === undefined || isValidTimeZone(event.timeZone))
    && typeof event.date === 'string'
    && typeof event.time === 'string'
    && typeof event.duration === 'string'
    && (event.color === 'blue' || event.color === 'violet' || event.color === 'amber' || event.color === 'emerald')
    && isOptionalIdList(event.taskIds)
    && isOptionalIdList(event.noteIds)
}

export function isCalendarEventArray(value: unknown): value is CalendarEvent[] {
  return Array.isArray(value) && value.every(isCalendarEvent) && new Set(value.map((item) => item.id)).size === value.length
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
