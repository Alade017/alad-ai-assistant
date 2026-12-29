import type { Memory, Note, Reminder, Task } from '../types/domain'
import type { MemoryService, NotesService, ReminderService, TaskService } from './interfaces'
import { LocalStorageRepository } from './localStorageRepository'
import { failure, success } from './result'

const STORAGE_VERSION = 1

const seedTasks: Task[] = [
  { id: 'task-1', title: 'Review Q4 planning brief', category: 'Work', priority: 'High', dueDate: 'Today', completed: false },
]

const taskRepository = new LocalStorageRepository<Task[]>('alad.user.records.tasks')
const reminderRepository = new LocalStorageRepository<Reminder[]>('alad.user.records.reminders')
const noteRepository = new LocalStorageRepository<Note[]>('alad.user.records.notes')
const memoryRepository = new LocalStorageRepository<Memory[]>('alad.user.records.memory')

const isTaskArray = (value: unknown): value is Task[] => Array.isArray(value) && value.every((item) => typeof item === 'object' && item !== null && typeof (item as Task).id === 'string' && typeof (item as Task).title === 'string')
const isReminderArray = (value: unknown): value is Reminder[] => Array.isArray(value) && value.every((item) => typeof item === 'object' && item !== null && typeof (item as Reminder).id === 'string' && typeof (item as Reminder).title === 'string')
const isNoteArray = (value: unknown): value is Note[] => Array.isArray(value) && value.every((item) => typeof item === 'object' && item !== null && typeof (item as Note).id === 'string' && typeof (item as Note).title === 'string')
const isMemoryArray = (value: unknown): value is Memory[] => Array.isArray(value) && value.every((item) => typeof item === 'object' && item !== null && typeof (item as Memory).id === 'string' && typeof (item as Memory).title === 'string' && typeof (item as Memory).content === 'string')

function storageWriteFailure<T>() {
  return failure<T>('STORAGE_UNAVAILABLE', 'Browser storage could not persist this change.', false)
}

function readTaskData(): Task[] {
  return taskRepository.readDetailed({
    fallback: seedTasks,
    expectedVersion: STORAGE_VERSION,
    validate: isTaskArray,
    migrate: (value, fromVersion) => fromVersion <= 0 && isTaskArray(value) ? value : null,
  }).value
}

export const mockTaskService: TaskService = {
  async getTasks() { return success(readTaskData()) },
  async createTask(task) {
    const data = readTaskData()
    const created = { ...task, id: crypto.randomUUID() }
    return taskRepository.write([created, ...data], STORAGE_VERSION)
      ? success(created)
      : storageWriteFailure<Task>()
  },
  async updateTask(task) {
    const data = readTaskData()
    return taskRepository.write(data.map((item) => item.id === task.id ? task : item), STORAGE_VERSION)
      ? success(task)
      : storageWriteFailure<Task>()
  },
  async deleteTask(id) {
    const data = readTaskData()
    return taskRepository.write(data.filter((item) => item.id !== id), STORAGE_VERSION)
      ? success(id)
      : storageWriteFailure<string>()
  },
}

function readReminderData(): Reminder[] {
  return reminderRepository.readDetailed({ fallback: [], expectedVersion: STORAGE_VERSION, validate: isReminderArray, migrate: (value, fromVersion) => fromVersion <= 0 && isReminderArray(value) ? value : null }).value
}

export const mockReminderService: ReminderService = {
  async getReminders() { return success(readReminderData()) },
  async createReminder(reminder) { const data = readReminderData(); const created = { ...reminder, id: crypto.randomUUID() }; return reminderRepository.write([created, ...data], STORAGE_VERSION) ? success(created) : storageWriteFailure<Reminder>() },
  async updateReminder(reminder) { const data = readReminderData(); return reminderRepository.write(data.map((item) => item.id === reminder.id ? reminder : item), STORAGE_VERSION) ? success(reminder) : storageWriteFailure<Reminder>() },
  async deleteReminder(id) { const data = readReminderData(); return reminderRepository.write(data.filter((item) => item.id !== id), STORAGE_VERSION) ? success(id) : storageWriteFailure<string>() },
}

function readNoteData(): Note[] {
  return noteRepository.readDetailed({ fallback: [], expectedVersion: STORAGE_VERSION, validate: isNoteArray, migrate: (value, fromVersion) => fromVersion <= 0 && isNoteArray(value) ? value : null }).value
}

export const mockNotesService: NotesService = {
  async getNotes() { return success(readNoteData()) },
  async createNote(note) { const data = readNoteData(); const created = { ...note, id: crypto.randomUUID() }; return noteRepository.write([created, ...data], STORAGE_VERSION) ? success(created) : storageWriteFailure<Note>() },
  async updateNote(note) { const data = readNoteData(); return noteRepository.write(data.map((item) => item.id === note.id ? note : item), STORAGE_VERSION) ? success(note) : storageWriteFailure<Note>() },
  async deleteNote(id) { const data = readNoteData(); return noteRepository.write(data.filter((item) => item.id !== id), STORAGE_VERSION) ? success(id) : storageWriteFailure<string>() },
}

function readMemoryData(): Memory[] {
  return memoryRepository.readDetailed({ fallback: [], expectedVersion: STORAGE_VERSION, validate: isMemoryArray, migrate: (value, fromVersion) => fromVersion <= 0 && isMemoryArray(value) ? value : null }).value
}

export const mockMemoryService: MemoryService = {
  async getMemories() { return success(readMemoryData()) },
  async createMemory(memory) { const data = readMemoryData(); const created = { ...memory, id: crypto.randomUUID() }; return memoryRepository.write([created, ...data], STORAGE_VERSION) ? success(created) : storageWriteFailure<Memory>() },
  async updateMemory(memory) { const data = readMemoryData(); return memoryRepository.write(data.map((item) => item.id === memory.id ? memory : item), STORAGE_VERSION) ? success(memory) : storageWriteFailure<Memory>() },
  async deleteMemory(id) { const data = readMemoryData(); return memoryRepository.write(data.filter((item) => item.id !== id), STORAGE_VERSION) ? success(id) : storageWriteFailure<string>() },
}
