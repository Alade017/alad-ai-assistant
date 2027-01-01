import { beforeEach, describe, expect, it, vi } from 'vitest'
import { failure, success } from './result'

const mockServices = vi.hoisted(() => ({
  tasks: { createTask: vi.fn() },
  reminders: { createReminder: vi.fn() },
  notes: { createNote: vi.fn() },
  memory: { createMemory: vi.fn() },
}))

vi.mock('./serviceRegistry', () => ({ services: mockServices }))

import { tryExecuteAssistantAction } from './assistantActions'

beforeEach(() => {
  vi.clearAllMocks()
})

describe('tryExecuteAssistantAction', () => {
  it('returns unhandled for regular conversation prompts', async () => {
    const result = await tryExecuteAssistantAction('Plan my week carefully')
    expect(result.handled).toBe(false)
    expect(mockServices.tasks.createTask).not.toHaveBeenCalled()
    expect(mockServices.reminders.createReminder).not.toHaveBeenCalled()
    expect(mockServices.notes.createNote).not.toHaveBeenCalled()
    expect(mockServices.memory.createMemory).not.toHaveBeenCalled()
  })

  it('creates a task through the task service', async () => {
    mockServices.tasks.createTask.mockImplementation(async (task) => success({ ...task, id: 'task-1' }))
    const result = await tryExecuteAssistantAction('Create task Review Q4 budget')
    expect(result.handled).toBe(true)
    expect(result.ok).toBe(true)
    expect(result.targetRoute).toBe('/tasks')
    expect(result.summary).toContain('Review Q4 budget')
    expect(mockServices.tasks.createTask).toHaveBeenCalledOnce()
  })

  it('creates a reminder through the reminder service', async () => {
    mockServices.reminders.createReminder.mockImplementation(async (reminder) => success({ ...reminder, id: 'rem-1' }))
    const result = await tryExecuteAssistantAction('Remind me to call Maya')
    expect(result.handled).toBe(true)
    expect(result.ok).toBe(true)
    expect(result.targetRoute).toBe('/reminders')
    expect(result.summary).toContain('call Maya')
    expect(mockServices.reminders.createReminder).toHaveBeenCalledOnce()
  })

  it('creates a note through the notes service', async () => {
    mockServices.notes.createNote.mockImplementation(async (note) => success({ ...note, id: 'note-1' }))
    const result = await tryExecuteAssistantAction('Save note Launch checklist')
    expect(result.handled).toBe(true)
    expect(result.ok).toBe(true)
    expect(result.targetRoute).toBe('/notes')
    expect(result.summary).toContain('Launch checklist')
    expect(mockServices.notes.createNote).toHaveBeenCalledOnce()
  })

  it('saves memory through the memory service', async () => {
    mockServices.memory.createMemory.mockImplementation(async (memory) => success({ ...memory, id: 'mem-1', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }))
    const result = await tryExecuteAssistantAction('Remember that I prefer concise replies')
    expect(result.handled).toBe(true)
    expect(result.ok).toBe(true)
    expect(result.targetRoute).toBe('/memory')
    expect(result.summary).toContain('I prefer concise replies')
    expect(mockServices.memory.createMemory).toHaveBeenCalledOnce()
  })

  it('surfaces service failures honestly', async () => {
    mockServices.tasks.createTask.mockResolvedValue(failure('STORAGE_UNAVAILABLE', 'Storage full', false))
    const result = await tryExecuteAssistantAction('Add task Ship release')
    expect(result.handled).toBe(true)
    expect(result.ok).toBe(false)
    expect(result.summary).toContain('Storage full')
  })
})
