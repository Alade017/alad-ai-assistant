import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Reminder } from '../types/domain'
import { success } from '../services/result'

const mockReminderService = vi.hoisted(() => ({
  getReminders: vi.fn(),
  createReminder: vi.fn(),
  updateReminder: vi.fn(),
  deleteReminder: vi.fn(),
}))

vi.mock('../services/serviceRegistry', () => ({ services: { reminders: mockReminderService } }))

import { Reminders } from './Reminders'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const existingReminder: Reminder = {
  id: 'reminder-existing',
  title: 'Existing reminder',
  date: '2027-01-05',
  time: '09:00',
  repeat: 'None',
  completed: false,
}

function mount() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => root.render(createElement(Reminders)))
  return { container, root }
}

function unmount(view: { container: HTMLDivElement; root: Root }) {
  act(() => view.root.unmount())
  view.container.remove()
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve() })
}

function click(container: HTMLElement, labelOrText: string) {
  const button = [...container.querySelectorAll('button')].find((item) =>
    item.getAttribute('aria-label') === labelOrText || item.textContent?.trim().startsWith(labelOrText),
  )
  if (!button) throw new Error(`Button not found: ${labelOrText}`)
  act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })))
}

function input(container: HTMLElement, name: string, value: string) {
  const field = container.querySelector(`[aria-label="${name}"]`)
  if (!(field instanceof HTMLInputElement)) throw new Error(`Input not found: ${name}`)
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  setter?.call(field, value)
  act(() => field.dispatchEvent(new Event('input', { bubbles: true })))
  act(() => field.dispatchEvent(new Event('change', { bubbles: true })))
}

beforeEach(() => {
  vi.clearAllMocks()
  mockReminderService.getReminders.mockResolvedValue(success([existingReminder]))
  mockReminderService.createReminder.mockImplementation(async (reminder: Omit<Reminder, 'id'>) =>
    success({ ...reminder, id: 'reminder-created' }),
  )
  mockReminderService.updateReminder.mockImplementation(async (reminder: Reminder) => success(reminder))
  mockReminderService.deleteReminder.mockResolvedValue(success(existingReminder.id))
})

describe('Reminders page service integration', () => {
  it('loads reminders from the service without seeded local records', async () => {
    const view = mount()
    expect(view.container.querySelector('[role="status"]')?.textContent).toContain('Loading reminders')
    await flush()

    expect(mockReminderService.getReminders).toHaveBeenCalledOnce()
    expect(view.container.textContent).toContain('Existing reminder')
    expect(view.container.textContent).not.toContain('Team stand-up')
    unmount(view)
  })

  it('creates a reminder through the service and renders the returned record', async () => {
    const view = mount()
    await flush()
    input(view.container, 'New reminder title', '  New reminder  ')
    click(view.container, 'Add reminder')
    await flush()

    expect(mockReminderService.createReminder).toHaveBeenCalledWith(expect.objectContaining({
      title: 'New reminder',
      time: '17:00',
      repeat: 'None',
      completed: false,
    }))
    expect(view.container.textContent).toContain('New reminder')
    unmount(view)
  })

  it('edits an existing reminder through the service', async () => {
    const view = mount()
    await flush()
    click(view.container, 'Edit Existing reminder')
    const dialog = view.container.querySelector('[role="dialog"]')
    expect(dialog).not.toBeNull()
    const titleInput = dialog!.querySelector('input') as HTMLInputElement
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(titleInput, 'Updated reminder')
    act(() => titleInput.dispatchEvent(new Event('input', { bubbles: true })))
    act(() => titleInput.dispatchEvent(new Event('change', { bubbles: true })))
    click(view.container, 'Save changes')
    await flush()

    expect(mockReminderService.updateReminder).toHaveBeenCalledWith(expect.objectContaining({
      id: existingReminder.id,
      title: 'Updated reminder',
    }))
    expect(view.container.textContent).toContain('Updated reminder')
    unmount(view)
  })

  it('deletes a reminder through the service before removing it from the page', async () => {
    const view = mount()
    await flush()
    click(view.container, 'Delete Existing reminder')
    await flush()

    expect(mockReminderService.deleteReminder).toHaveBeenCalledWith(existingReminder.id)
    expect(view.container.textContent).not.toContain('Existing reminder')
    expect(view.container.textContent).toContain("You're all caught up")
    unmount(view)
  })

  it('updates completion through the service before changing the displayed state', async () => {
    const view = mount()
    await flush()
    click(view.container, 'Mark complete')
    await flush()

    expect(mockReminderService.updateReminder).toHaveBeenCalledWith({ ...existingReminder, completed: true })
    expect(view.container.textContent).toContain('Marked complete')
    unmount(view)
  })

  it('keeps the reminder visible when a service mutation fails', async () => {
    mockReminderService.deleteReminder.mockResolvedValue({
      ok: false,
      error: { code: 'STORAGE_UNAVAILABLE', message: 'Storage is unavailable.', retryable: false },
    })
    const view = mount()
    await flush()
    click(view.container, 'Delete Existing reminder')
    await flush()

    expect(view.container.textContent).toContain('Existing reminder')
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('Storage is unavailable.')
    unmount(view)
  })

  it('shows a load error and retries through the service', async () => {
    mockReminderService.getReminders
      .mockRejectedValueOnce(new Error('Reminder storage is unavailable.'))
      .mockResolvedValueOnce(success([existingReminder]))
    const view = mount()
    await flush()

    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('Reminder storage is unavailable.')
    click(view.container, 'Retry loading')
    await flush()

    expect(mockReminderService.getReminders).toHaveBeenCalledTimes(2)
    expect(view.container.textContent).toContain('Existing reminder')
    unmount(view)
  })
})
