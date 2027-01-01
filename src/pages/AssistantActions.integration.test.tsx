import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Assistant } from './Assistant'
import { conversationManager } from '../services/conversationManager'
import { services } from '../services/serviceRegistry'
import { failure } from '../services/result'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function mountAssistant() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => {
    root.render(createElement(MemoryRouter, { initialEntries: ['/assistant'] }, createElement(Assistant)))
  })
  return { container, root }
}

function unmount(view: { container: HTMLDivElement; root: Root }) {
  act(() => view.root.unmount())
  view.container.remove()
}

async function flush(ticks = 6) {
  for (let i = 0; i < ticks; i += 1) {
    await act(async () => {
      await Promise.resolve()
    })
  }
}

async function submitMessage(container: HTMLElement, text: string) {
  const textarea = container.querySelector('textarea[aria-label="Message ALAD"]')
  if (!(textarea instanceof HTMLTextAreaElement)) throw new Error('Composer textarea not found')
  const setter = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set
  setter?.call(textarea, text)
  act(() => textarea.dispatchEvent(new Event('input', { bubbles: true })))
  act(() => textarea.dispatchEvent(new Event('change', { bubbles: true })))
  await flush(2)
  const sendButton = container.querySelector('button[aria-label="Send message"]')
  if (!(sendButton instanceof HTMLButtonElement)) throw new Error('Send button not found')
  act(() => sendButton.dispatchEvent(new MouseEvent('click', { bubbles: true })))
  await flush(8)
}

beforeEach(async () => {
  window.localStorage.clear()
  // jsdom may not implement scrollIntoView
  Element.prototype.scrollIntoView = vi.fn()
  await conversationManager.load()
  await conversationManager.create('Integration test chat')
})

afterEach(() => {
  vi.restoreAllMocks()
})

describe('Assistant productivity action integration', () => {
  it('executes "Create task: Finish my portfolio." and persists the task without generic fallback', async () => {
    const aiSpy = vi.spyOn(services.ai, 'stream')
    const view = mountAssistant()
    await flush()

    await submitMessage(view.container, 'Create task: Finish my portfolio.')

    const tasks = await services.tasks.getTasks()
    expect(tasks.ok).toBe(true)
    if (tasks.ok) {
      expect(tasks.data.some((task) => task.title === 'Finish my portfolio')).toBe(true)
    }
    expect(view.container.textContent).toContain('Task created: "Finish my portfolio"')
    expect(view.container.textContent).toContain('View Tasks')
    expect(view.container.textContent).not.toContain("I've organized the key points")
    expect(aiSpy).not.toHaveBeenCalled()
    unmount(view)
  })

  it('executes "Remind me to attend my meeting tomorrow." and creates a tomorrow reminder', async () => {
    const aiSpy = vi.spyOn(services.ai, 'stream')
    const view = mountAssistant()
    await flush()

    await submitMessage(view.container, 'Remind me to attend my meeting tomorrow.')

    const tomorrow = new Date()
    tomorrow.setDate(tomorrow.getDate() + 1)
    const tomorrowKey = `${tomorrow.getFullYear()}-${String(tomorrow.getMonth() + 1).padStart(2, '0')}-${String(tomorrow.getDate()).padStart(2, '0')}`

    const reminders = await services.reminders.getReminders()
    expect(reminders.ok).toBe(true)
    if (reminders.ok) {
      expect(reminders.data.some((r) => r.title === 'attend my meeting' && r.date === tomorrowKey)).toBe(true)
    }
    expect(view.container.textContent).toContain('Reminder created: "attend my meeting"')
    expect(view.container.textContent).toContain(tomorrowKey)
    expect(view.container.textContent).toContain('View Reminders')
    expect(view.container.textContent).not.toContain("I've organized the key points")
    expect(aiSpy).not.toHaveBeenCalled()
    unmount(view)
  })

  it('executes "Save note: Ideas for my next project." and persists the note', async () => {
    const aiSpy = vi.spyOn(services.ai, 'stream')
    const view = mountAssistant()
    await flush()

    await submitMessage(view.container, 'Save note: Ideas for my next project.')

    const notes = await services.notes.getNotes()
    expect(notes.ok).toBe(true)
    if (notes.ok) {
      expect(notes.data.some((note) => note.content === 'Ideas for my next project')).toBe(true)
    }
    expect(view.container.textContent).toContain('Note saved: "Ideas for my next project"')
    expect(view.container.textContent).toContain('View Notes')
    expect(view.container.textContent).not.toContain("I've organized the key points")
    expect(aiSpy).not.toHaveBeenCalled()
    unmount(view)
  })

  it('executes "Remember that I prefer concise responses." and persists the memory', async () => {
    const aiSpy = vi.spyOn(services.ai, 'stream')
    const view = mountAssistant()
    await flush()

    await submitMessage(view.container, 'Remember that I prefer concise responses.')

    const memories = await services.memory.getMemories()
    expect(memories.ok).toBe(true)
    if (memories.ok) {
      expect(memories.data.some((memory) => memory.content === 'I prefer concise responses')).toBe(true)
    }
    expect(view.container.textContent).toContain('Saved to memory: "I prefer concise responses"')
    expect(view.container.textContent).toContain('View Memory')
    expect(view.container.textContent).not.toContain("I've organized the key points")
    expect(aiSpy).not.toHaveBeenCalled()
    unmount(view)
  })

  it('handles empty command input without calling the service or generic fallback', async () => {
    const taskSpy = vi.spyOn(services.tasks, 'createTask')
    const aiSpy = vi.spyOn(services.ai, 'stream')
    const view = mountAssistant()
    await flush()

    await submitMessage(view.container, 'Create task:')

    expect(taskSpy).not.toHaveBeenCalled()
    expect(aiSpy).not.toHaveBeenCalled()
    expect(view.container.textContent).toContain('please include a task title')
    unmount(view)
  })

  it('displays actual service errors without claiming success when an action fails', async () => {
    vi.spyOn(services.tasks, 'createTask').mockResolvedValueOnce(
      failure('STORAGE_UNAVAILABLE', 'Disk quota exceeded.', false),
    )
    const aiSpy = vi.spyOn(services.ai, 'stream')
    const view = mountAssistant()
    await flush()

    await submitMessage(view.container, 'Create task: Deploy app')

    expect(view.container.textContent).toContain('Could not create task: Disk quota exceeded.')
    expect(view.container.textContent).not.toContain('Task created:')
    expect(view.container.textContent).not.toContain('View Tasks')
    expect(aiSpy).not.toHaveBeenCalled()
    unmount(view)
  })

  it('preserves ordinary conversational responses for non-command prompts', async () => {
    const aiSpy = vi.spyOn(services.ai, 'stream').mockImplementation(async function* () {
      yield { type: 'started', messageId: 'm1' }
      yield { type: 'chunk', messageId: 'm1', content: 'Hello from ALAD mock stream.' }
      yield { type: 'complete', messageId: 'm1' }
    })
    const view = mountAssistant()
    await flush()

    await submitMessage(view.container, 'Hello ALAD')

    expect(aiSpy).toHaveBeenCalledOnce()
    expect(view.container.textContent).toContain('Hello from ALAD mock stream.')
    unmount(view)
  })
})
