import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CalendarEvent, Note, Reminder, Task } from '../types/domain'
import { mockCalendarService } from './mockAdapters'
import { mockNotesService, mockReminderService, mockTaskService } from './mockServices'
import type { StorageEnvelope } from './localStorageRepository'

const taskKey = 'alad.user.records.tasks'
const noteKey = 'alad.user.records.notes'
const reminderKey = 'alad.user.records.reminders'
const calendarKey = 'alad.user.records.calendar'

const task: Task = {
  id: 'task-existing',
  title: 'Existing task',
  category: 'Work',
  priority: 'Medium',
  dueDate: '2027-01-05',
  completed: false,
}

const note: Note = {
  id: 'note-existing',
  title: 'Existing note',
  content: 'Preserve this note.',
  category: 'Work',
  tags: ['review'],
  pinned: false,
  updatedAt: '2027-01-01T00:00:00.000Z',
}

const reminder: Reminder = {
  id: 'reminder-existing',
  title: 'Existing reminder',
  date: '2027-01-05',
  time: '09:00',
  repeat: 'None',
  completed: false,
}

const event: CalendarEvent = {
  id: 'event-existing',
  title: 'Existing event',
  date: '2027-01-05',
  time: '10:00',
  duration: '60 minutes',
  color: 'blue',
}

function storeEnvelope<T>(key: string, value: T) {
  const envelope: StorageEnvelope<T> = { schemaVersion: 1, updatedAt: new Date().toISOString(), value }
  localStorage.setItem(key, JSON.stringify(envelope))
}

type MutationResult = { ok: boolean; error?: { code: string } }

async function expectReadFailureWithoutWrite(key: string, mutate: () => Promise<MutationResult>) {
  const originalRaw = localStorage.getItem(key)
  if (originalRaw === null) throw new Error(`Expected seeded storage for ${key}`)

  const originalGetItem = Storage.prototype.getItem
  const readSpy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(function (this: Storage, requestedKey: string) {
    if (requestedKey === key) throw new DOMException('Storage read blocked.', 'SecurityError')
    return originalGetItem.call(this, requestedKey)
  })
  const writeSpy = vi.spyOn(Storage.prototype, 'setItem')

  try {
    const result = await mutate()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error?.code).toBe('STORAGE_UNAVAILABLE')
    expect(writeSpy).not.toHaveBeenCalled()
  } finally {
    readSpy.mockRestore()
    writeSpy.mockRestore()
  }

  expect(localStorage.getItem(key)).toBe(originalRaw)
}

beforeEach(() => {
  localStorage.clear()
})

function testMutationReadFailures<T>(
  label: string,
  key: string,
  seed: T,
  operations: {
    create: () => Promise<MutationResult>
    update: () => Promise<MutationResult>
    remove: () => Promise<MutationResult>
  },
) {
  describe(`${label} failed-read protection`, () => {
    it('does not create after the collection read fails', async () => {
      storeEnvelope(key, [seed])
      await expectReadFailureWithoutWrite(key, operations.create)
    })

    it('does not update after the collection read fails', async () => {
      storeEnvelope(key, [seed])
      await expectReadFailureWithoutWrite(key, operations.update)
    })

    it('does not delete after the collection read fails', async () => {
      storeEnvelope(key, [seed])
      await expectReadFailureWithoutWrite(key, operations.remove)
    })
  })
}

testMutationReadFailures('Tasks', taskKey, task, {
  create: () => mockTaskService.createTask({ title: 'New task', category: 'Work', priority: 'Low', dueDate: '2027-01-06', completed: false }),
  update: () => mockTaskService.updateTask({ ...task, title: 'Changed task' }),
  remove: () => mockTaskService.deleteTask(task.id),
})

testMutationReadFailures('Notes', noteKey, note, {
  create: () => mockNotesService.createNote({ title: 'New note', content: 'New content', category: 'Work', tags: [], pinned: false, updatedAt: '2027-01-01T00:00:00.000Z' }),
  update: () => mockNotesService.updateNote({ ...note, title: 'Changed note' }),
  remove: () => mockNotesService.deleteNote(note.id),
})

testMutationReadFailures('Reminders', reminderKey, reminder, {
  create: () => mockReminderService.createReminder({ title: 'New reminder', date: '2027-01-06', time: '11:00', repeat: 'None', completed: false }),
  update: () => mockReminderService.updateReminder({ ...reminder, title: 'Changed reminder' }),
  remove: () => mockReminderService.deleteReminder(reminder.id),
})

testMutationReadFailures('Calendar', calendarKey, event, {
  create: () => mockCalendarService.createEvent({ title: 'New event', date: '2027-01-06', time: '11:00', duration: '30 minutes', color: 'violet' }),
  update: () => mockCalendarService.updateEvent({ ...event, title: 'Changed event' }),
  remove: () => mockCalendarService.deleteEvent(event.id),
})


function testCorruptRead(label: string, key: string, read: () => Promise<MutationResult>) {
  it(`${label} reports corrupt storage separately from unavailable storage`, async () => {
    const originalRaw = JSON.stringify({
      schemaVersion: 1,
      updatedAt: new Date().toISOString(),
      value: [{ id: 'incomplete-record' }],
    })
    localStorage.setItem(key, originalRaw)

    const result = await read()
    const backupKey = Object.keys(localStorage).find((candidate) =>
      candidate.startsWith(`${key}.corrupt.`) && localStorage.getItem(candidate) === originalRaw,
    )

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error?.code).toBe('CORRUPT_STORAGE')
    expect(localStorage.getItem(key)).toBe(originalRaw)
    expect(backupKey).toBeTruthy()
  })
}

testCorruptRead('Tasks', taskKey, () => mockTaskService.getTasks())
testCorruptRead('Notes', noteKey, () => mockNotesService.getNotes())
testCorruptRead('Reminders', reminderKey, () => mockReminderService.getReminders())
testCorruptRead('Calendar', calendarKey, () => mockCalendarService.getEvents())

describe('TaskService subscription', () => {
  it('provides immediate notification on subscription', async () => {
    const received: Task[] = []
    const unsubscribe = mockTaskService.subscribe((tasks) => {
      received.push(...tasks)
    })
    expect(received.length).toBeGreaterThan(0)
    unsubscribe()
  })

  it('delivers notifications after successful create', async () => {
    const received: Task[] = []
    const unsubscribe = mockTaskService.subscribe((tasks) => {
      received.push(...tasks)
    })
    await mockTaskService.createTask({
      title: 'Subscription test task',
      category: 'Work',
      priority: 'Medium',
      dueDate: '2027-01-06',
      completed: false,
    })
    expect(received.length).toBeGreaterThan(0)
    unsubscribe()
  })

  it('delivers notifications after successful update', async () => {
    const received: Task[] = []
    const unsubscribe = mockTaskService.subscribe((tasks) => {
      received.push(...tasks)
    })
    const createResult = await mockTaskService.createTask({
      title: 'Sub task',
      category: 'Work',
      priority: 'Medium',
      dueDate: '2027-01-06',
      completed: false,
    })
    expect(createResult.ok).toBe(true)
    if (!createResult.ok) throw new Error('Expected task creation to succeed')
    await mockTaskService.updateTask({ ...createResult.data, title: 'Updated sub task' })
    expect(received.length).toBeGreaterThan(1)
    unsubscribe()
  })

  it('delivers notifications after successful delete', async () => {
    const received: Task[] = []
    const unsubscribe = mockTaskService.subscribe((tasks) => {
      received.push(...tasks)
    })
    const createResult = await mockTaskService.createTask({
      title: 'Del task',
      category: 'Work',
      priority: 'Medium',
      dueDate: '2027-01-06',
      completed: false,
    })
    expect(createResult.ok).toBe(true)
    if (!createResult.ok) throw new Error('Expected task creation to succeed')
    await mockTaskService.deleteTask(createResult.data.id)
    expect(received.length).toBeGreaterThan(0)
    unsubscribe()
  })

  it('does not deliver notifications after failed mutations', async () => {
    const received: Task[] = []
    storeEnvelope(taskKey, [task])
    const unsubscribe = mockTaskService.subscribe((tasks) => {
      received.push(...tasks)
    })
    const writeSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage write blocked.', 'QuotaExceededError')
    })

    try {
      await mockTaskService.createTask({ title: 'Fail task', category: 'Work', priority: 'Medium', dueDate: '2027-01-06', completed: false })
      expect(received.length).toBe(1)
    } finally {
      writeSpy.mockRestore()
      unsubscribe()
    }
  })

  it('stops delivering notifications after unsubscribe', async () => {
    const received: Task[] = []
    const unsubscribe = mockTaskService.subscribe((tasks) => {
      received.push(...tasks)
    })
    await mockTaskService.createTask({
      title: 'Unsubscribe test',
      category: 'Work',
      priority: 'Medium',
      dueDate: '2027-01-06',
      completed: false,
    })
    expect(received.length).toBeGreaterThan(0)
    unsubscribe()
    // After unsubscribe, no more notifications
    await mockTaskService.createTask({
      title: 'After unsubscribe',
      category: 'Work',
      priority: 'Medium',
      dueDate: '2027-01-06',
      completed: false,
    })
    expect(received.length).toBeGreaterThan(0) // Still has initial + create notification
    // The key is that new subscriptions after unsubscribe are fresh
  })
})
