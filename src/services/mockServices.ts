import type { Memory, MemorySource, NewMemory, Note, Reminder, Task } from '../types/domain'
import { isMemory, isMemoryArray, isMemoryCategory } from '../types/domain'
import type { MemoryService, NotesService, ReminderService, TaskService } from './interfaces'
import { LocalStorageRepository } from './localStorageRepository'
import { failure, success } from './result'
import type { ServiceResult } from './result'

const STORAGE_VERSION = 1
const NOTE_STORAGE_VERSION = 2
const MEMORY_STORAGE_VERSION = 2

const seedTasks: Task[] = [
  { id: 'task-1', title: 'Review Q4 planning brief', category: 'Work', priority: 'High', dueDate: 'Today', completed: false },
]

const taskRepository = new LocalStorageRepository<Task[]>('alad.user.records.tasks')
const reminderRepository = new LocalStorageRepository<Reminder[]>('alad.user.records.reminders')
const noteRepository = new LocalStorageRepository<Note[]>('alad.user.records.notes')
const taskSubscribers = new Set<(tasks: Task[]) => void>()
// localStorage read-modify-write is not transactional across tabs; concurrent edits can overwrite each other.
const memoryRepository = new LocalStorageRepository<Memory[]>('alad.user.records.memory')

const isTaskArray = (value: unknown): value is Task[] => Array.isArray(value) && value.every((item) => {
  if (typeof item !== 'object' || item === null) return false
  const task = item as Task
  return typeof task.id === 'string' && task.id.trim().length > 0
    && typeof task.title === 'string' && task.title.trim().length > 0
    && typeof task.category === 'string'
    && (task.priority === 'Low' || task.priority === 'Medium' || task.priority === 'High')
    && typeof task.dueDate === 'string'
    && typeof task.completed === 'boolean'
})
const isReminderArray = (value: unknown): value is Reminder[] => Array.isArray(value) && value.every((item) => {
  if (typeof item !== 'object' || item === null) return false
  const reminder = item as Reminder
  return typeof reminder.id === 'string' && reminder.id.trim().length > 0
    && typeof reminder.title === 'string' && reminder.title.trim().length > 0
    && typeof reminder.date === 'string'
    && typeof reminder.time === 'string'
    && (reminder.repeat === 'None' || reminder.repeat === 'Daily' || reminder.repeat === 'Weekly' || reminder.repeat === 'Monthly')
    && typeof reminder.completed === 'boolean'
})
const isNoteArray = (value: unknown): value is Note[] => Array.isArray(value) && value.every((item) => {
  if (typeof item !== 'object' || item === null) return false
  const note = item as Note
  return typeof note.id === 'string' && note.id.trim().length > 0
    && typeof note.title === 'string' && note.title.trim().length > 0
    && typeof note.content === 'string'
    && typeof note.category === 'string'
    && Array.isArray(note.tags) && note.tags.every((tag) => typeof tag === 'string')
    && typeof note.pinned === 'boolean'
    && typeof note.updatedAt === 'string' && Number.isFinite(Date.parse(note.updatedAt))
})

function storageWriteFailure<T>() {
  return failure<T>('STORAGE_UNAVAILABLE', 'Browser storage could not persist this change.', false)
}

function readCollection<T>(
  repository: LocalStorageRepository<T[]>,
  fallback: T[],
  validate: (value: unknown) => boolean,
  migrate: (value: unknown, fromVersion: number) => T[] | null,
): ServiceResult<T[]> {
  const result = repository.readDetailed({ fallback, expectedVersion: STORAGE_VERSION, validate, migrate })
  if (result.status === 'unavailable') {
    return failure('STORAGE_UNAVAILABLE', 'Browser storage is unavailable.', true)
  }
  if (result.status === 'corrupt') {
    return failure('CORRUPT_STORAGE', 'Stored data could not be read safely. The original data was preserved for recovery.', false)
  }
  return success(result.value)
}

function readTaskData(): ServiceResult<Task[]> {
  return readCollection(taskRepository, seedTasks, isTaskArray, (value, fromVersion) =>
    fromVersion <= 0 && isTaskArray(value) ? value : null)
}

function notifyTaskSubscribers() {
  const result = readTaskData()
  if (!result.ok) return
  for (const subscriber of taskSubscribers) {
    try {
      subscriber(result.data)
    } catch {
      continue
    }
  }
}

export const mockTaskService: TaskService = {
  async getTasks() { return readTaskData() },
  async createTask(task) {
    const result = readTaskData()
    if (!result.ok) return result
    const created = { ...task, id: crypto.randomUUID() }
    const writeSuccess = taskRepository.write([created, ...result.data], STORAGE_VERSION)
    if (writeSuccess) notifyTaskSubscribers()
    return writeSuccess ? success(created) : storageWriteFailure<Task>()
  },
  async updateTask(task) {
    const result = readTaskData()
    if (!result.ok) return result
    const writeSuccess = taskRepository.write(result.data.map((item) => item.id === task.id ? task : item), STORAGE_VERSION)
    if (writeSuccess) notifyTaskSubscribers()
    return writeSuccess ? success(task) : storageWriteFailure<Task>()
  },
  async deleteTask(id) {
    const result = readTaskData()
    if (!result.ok) return result
    const writeSuccess = taskRepository.write(result.data.filter((item) => item.id !== id), STORAGE_VERSION)
    if (writeSuccess) notifyTaskSubscribers()
    return writeSuccess ? success(id) : storageWriteFailure<string>()
  },
  subscribe(listener): () => void {
    taskSubscribers.add(listener)
    const result = readTaskData()
    if (result.ok) listener(result.data)
    return () => {
      taskSubscribers.delete(listener)
    }
  }
}

function readReminderData(): ServiceResult<Reminder[]> {
  return readCollection(reminderRepository, [], isReminderArray, (value, fromVersion) =>
    fromVersion <= 0 && isReminderArray(value) ? value : null)
}

export const mockReminderService: ReminderService = {
  async getReminders() { return readReminderData() },
  async createReminder(reminder) {
    const result = readReminderData()
    if (!result.ok) return result
    const created = { ...reminder, id: crypto.randomUUID() }
    return reminderRepository.write([created, ...result.data], STORAGE_VERSION)
      ? success(created)
      : storageWriteFailure<Reminder>()
  },
  async updateReminder(reminder) {
    const result = readReminderData()
    if (!result.ok) return result
    return reminderRepository.write(result.data.map((item) => item.id === reminder.id ? reminder : item), STORAGE_VERSION)
      ? success(reminder)
      : storageWriteFailure<Reminder>()
  },
  async deleteReminder(id) {
    const result = readReminderData()
    if (!result.ok) return result
    return reminderRepository.write(result.data.filter((item) => item.id !== id), STORAGE_VERSION)
      ? success(id)
      : storageWriteFailure<string>()
  },
}

function isLegacyNoteArray(value: unknown): value is Array<Record<string, unknown>> {
  return Array.isArray(value) && value.every((item) => {
    if (typeof item !== 'object' || item === null) return false
    const record = item as Record<string, unknown>
    return typeof record.id === 'string' && typeof record.content === 'string'
      && (record.title === undefined || typeof record.title === 'string')
  })
}

function migrateNoteRecords(value: unknown): Note[] | null {
  if (!isLegacyNoteArray(value)) return null
  const ids = new Set<string>()
  const migrated = value.map((record): Note | null => {
    const id = record.id as string
    if (!id.trim() || ids.has(id)) return null
    ids.add(id)
    const updatedAt = typeof record.updatedAt === 'string' && Number.isFinite(Date.parse(record.updatedAt))
      ? record.updatedAt : new Date().toISOString()
    return {
      ...(record as unknown as Note), id,
      title: typeof record.title === 'string' && record.title.trim() ? record.title.trim() : 'Untitled note',
      content: record.content as string,
      category: typeof record.category === 'string' && record.category.trim() ? record.category : 'Work',
      tags: Array.isArray(record.tags) ? record.tags.filter((tag): tag is string => typeof tag === 'string') : [],
      pinned: typeof record.pinned === 'boolean' ? record.pinned : false, updatedAt,
    }
  })
  if (migrated.some((note) => note === null)) return null
  const notes = migrated as Note[]
  return isNoteArray(notes) ? notes : null
}

function readNoteData(): ServiceResult<Note[]> {
  const result = noteRepository.readDetailed({
    fallback: [], expectedVersion: NOTE_STORAGE_VERSION, validate: isNoteArray,
    validateLegacy: isLegacyNoteArray, migrate: (value) => migrateNoteRecords(value),
  })
  if (result.status === 'unavailable') return failure('STORAGE_UNAVAILABLE', 'Browser storage is unavailable.', true)
  if (result.status === 'corrupt') return failure('CORRUPT_STORAGE', 'Stored notes could not be read safely. The original data was preserved for recovery.', false)
  return success(result.value)
}

export const mockNotesService: NotesService = {
  async getNotes() { return readNoteData() },
  async createNote(note) {
    const result = readNoteData()
    if (!result.ok) return result
    const created = { ...note, id: crypto.randomUUID() }
    return noteRepository.write([created, ...result.data], STORAGE_VERSION)
      ? success(created)
      : storageWriteFailure<Note>()
  },
  async updateNote(note) {
    const result = readNoteData()
    if (!result.ok) return result
    return noteRepository.write(result.data.map((item) => item.id === note.id ? note : item), STORAGE_VERSION)
      ? success(note)
      : storageWriteFailure<Note>()
  },
  async deleteNote(id) {
    const result = readNoteData()
    if (!result.ok) return result
    return noteRepository.write(result.data.filter((item) => item.id !== id), STORAGE_VERSION)
      ? success(id)
      : storageWriteFailure<string>()
  },
}

const validMemorySources: MemorySource[] = ['User', 'Assistant', 'Imported']

function isLegacyMemoryArray(value: unknown): value is Array<Record<string, unknown>> {
  return Array.isArray(value) && value.every((item) => {
    if (typeof item !== 'object' || item === null) return false
    const record = item as Record<string, unknown>
    return typeof record.id === 'string'
      && typeof record.title === 'string'
      && typeof record.content === 'string'
  })
}

function migrateMemoryRecords(value: unknown): Memory[] | null {
  if (!isLegacyMemoryArray(value)) return null
  const memoriesById = new Map<string, Memory>()
  const migrationTimestamp = new Date().toISOString()

  for (const record of value) {
    if (typeof record.id !== 'string' || typeof record.title !== 'string' || typeof record.content !== 'string') return null
    if (!record.id.trim() || !record.title.trim() || !record.content.trim()) return null
    if (record.category !== undefined && !isMemoryCategory(record.category)) return null
    if (record.source !== undefined && !validMemorySources.includes(record.source as MemorySource)) return null
    if (record.sourceReference !== undefined && typeof record.sourceReference !== 'string') return null

    const createdAt = typeof record.createdAt === 'string' && Number.isFinite(Date.parse(record.createdAt))
      ? record.createdAt
      : typeof record.updatedAt === 'string' && Number.isFinite(Date.parse(record.updatedAt))
        ? record.updatedAt
        : migrationTimestamp
    const updatedAt = typeof record.updatedAt === 'string' && Number.isFinite(Date.parse(record.updatedAt))
      ? record.updatedAt
      : createdAt
    const memory: Memory = {
      id: record.id,
      title: record.title,
      content: record.content,
      category: isMemoryCategory(record.category) ? record.category : 'General knowledge',
      source: validMemorySources.includes(record.source as MemorySource) ? record.source as MemorySource : 'Imported',
      ...(typeof record.sourceReference === 'string' ? { sourceReference: record.sourceReference } : {}),
      createdAt,
      updatedAt,
    }
    const previous = memoriesById.get(memory.id)
    if (previous && JSON.stringify(previous) !== JSON.stringify(memory)) return null
    if (!previous) memoriesById.set(memory.id, memory)
  }

  const migrated = [...memoriesById.values()]
  return isMemoryArray(migrated) ? migrated : null
}

function readMemoryData(): import('./result').ServiceResult<Memory[]> {
  const result = memoryRepository.readDetailed({
    fallback: [],
    expectedVersion: MEMORY_STORAGE_VERSION,
    validate: isLegacyMemoryArray,
    migrate: (value, fromVersion) => fromVersion <= 1 ? migrateMemoryRecords(value) : null,
    deferMigrationWrite: true,
  })

  if (result.status === 'unavailable') return failure('STORAGE_UNAVAILABLE', 'Browser storage is unavailable.', true)
  if (result.status === 'corrupt') return failure('CORRUPT_STORAGE', 'Memory data could not be read safely. The original data was preserved for recovery.', false)
  if (result.status === 'missing') return success([])

  if (result.status === 'migration-required') {
    const memories = result.value as Memory[]
    if (!memoryRepository.write(memories, MEMORY_STORAGE_VERSION)) {
      return failure('STORAGE_UNAVAILABLE', 'Memory data could not be migrated because browser storage is unavailable.', true)
    }
    return success(memories)
  }

  if (result.status === 'valid' || result.status === 'migrated') {
    if (isMemoryArray(result.value)) {
      return success(result.value)
    } else {
      memoryRepository.readDetailed({ fallback: [], expectedVersion: MEMORY_STORAGE_VERSION, validate: isMemoryArray })
      return failure('CORRUPT_STORAGE', 'Memory data could not be read safely. The original data was preserved for recovery.', false)
    }
  }

  const memories = migrateMemoryRecords(result.value)
  if (!memories) {
    memoryRepository.readDetailed({ fallback: [], expectedVersion: MEMORY_STORAGE_VERSION, validate: isMemoryArray })
    return failure('CORRUPT_STORAGE', 'Memory data could not be migrated safely. The original data was preserved for recovery.', false)
  }
  if (!memoryRepository.write(memories, MEMORY_STORAGE_VERSION)) return failure('STORAGE_UNAVAILABLE', 'Memory data could not be migrated because browser storage is unavailable.', true)
  return success(memories)
}

function validateNewMemory(memory: NewMemory) {
  return typeof memory.title === 'string'
    && memory.title.trim().length > 0
    && typeof memory.content === 'string'
    && memory.content.trim().length > 0
    && isMemoryCategory(memory.category)
    && validMemorySources.includes(memory.source)
    && (memory.sourceReference === undefined || typeof memory.sourceReference === 'string')
}

function nextMemoryTimestamp(updatedAt?: string) {
  const previous = updatedAt ? Date.parse(updatedAt) : Number.NaN
  return new Date(Math.max(Date.now(), Number.isFinite(previous) ? previous + 1 : 0)).toISOString()
}

export const mockMemoryService: MemoryService = {
  async getMemories() {
    const result = readMemoryData()
    return result.ok ? success([...result.data]) : result
  },
  async getMemory(id) {
    const result = readMemoryData()
    return result.ok ? success(result.data.find((memory) => memory.id === id) ?? null) : result
  },
  async createMemory(memory) {
    if (!validateNewMemory(memory)) return failure('VALIDATION', 'Memory title, content, category, or source is invalid.', false)
    const result = readMemoryData()
    if (!result.ok) return result

    const existingIds = new Set(result.data.map((item) => item.id))
    let id = crypto.randomUUID()
    while (existingIds.has(id)) id = crypto.randomUUID()
    const timestamp = nextMemoryTimestamp()
    const created: Memory = { ...memory, id, createdAt: timestamp, updatedAt: timestamp }
    if (!isMemory(created)) return failure('VALIDATION', 'Memory data is invalid.', false)
    return memoryRepository.write([created, ...result.data], MEMORY_STORAGE_VERSION)
      ? success(created)
      : storageWriteFailure<Memory>()
  },
  async updateMemory(memory) {
    if (!isMemory(memory)) return failure('VALIDATION', 'Memory data is invalid.', false)
    const result = readMemoryData()
    if (!result.ok) return result
    const existing = result.data.find((item) => item.id === memory.id)
    if (!existing) return failure('NOT_FOUND', 'Memory record was not found.', false)

    const updated: Memory = {
      ...memory,
      createdAt: existing.createdAt,
      updatedAt: nextMemoryTimestamp(existing.updatedAt),
    }
    const memories = result.data.map((item) => item.id === updated.id ? updated : item)
    return memoryRepository.write(memories, MEMORY_STORAGE_VERSION)
      ? success(updated)
      : storageWriteFailure<Memory>()
  },
  async deleteMemory(id) {
    const result = readMemoryData()
    if (!result.ok) return result
    if (!result.data.some((memory) => memory.id === id)) return failure('NOT_FOUND', 'Memory record was not found.', false)
    const memories = result.data.filter((memory) => memory.id !== id)
    return memoryRepository.write(memories, MEMORY_STORAGE_VERSION)
      ? success(id)
      : storageWriteFailure<string>()
  },
  async searchMemories(query) {
    const result = readMemoryData()
    if (!result.ok) return result
    const normalized = query.trim().toLocaleLowerCase()
    if (!normalized) return success(result.data)
    return success(result.data.filter((memory) =>
      `${memory.title} ${memory.content} ${memory.category} ${memory.source}`.toLocaleLowerCase().includes(normalized),
    ))
  },
  async getMemoriesByCategory(category) {
    if (!isMemoryCategory(category)) return failure('VALIDATION', 'Memory category is invalid.', false)
    const result = readMemoryData()
    return result.ok ? success(result.data.filter((memory) => memory.category === category)) : result
  },
}
