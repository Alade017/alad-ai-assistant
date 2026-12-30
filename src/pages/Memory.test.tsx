import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Memory } from '../types/domain'
import { success } from '../services/result'

const mockMemoryService = vi.hoisted(() => ({
  getMemories: vi.fn(),
  getMemory: vi.fn(),
  createMemory: vi.fn(),
  updateMemory: vi.fn(),
  deleteMemory: vi.fn(),
  searchMemories: vi.fn(),
  getMemoriesByCategory: vi.fn(),
}))

vi.mock('../services/serviceRegistry', () => ({ services: { memory: mockMemoryService } }))

import { Memory as MemoryPage } from './Memory'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const seededMemory: Memory = {
  id: 'memory-existing',
  title: 'Response preference',
  content: 'Use concise answers.',
  category: 'Personal preferences',
  source: 'User',
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
}

function mount() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => root.render(createElement(MemoryPage)))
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
  const button = [...container.querySelectorAll('button')].find((item) => item.getAttribute('aria-label') === labelOrText || item.textContent?.trim().startsWith(labelOrText))
  if (!button) throw new Error(`Button not found: ${labelOrText}`)
  act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })))
}

function input(container: HTMLElement, name: string, value: string) {
  const label = [...container.querySelectorAll('label')].find((item) => item.textContent?.includes(name))
  const field = label?.querySelector('input, textarea, select') ?? container.querySelector(`[aria-label="${name}"]`)
  if (!(field instanceof HTMLInputElement || field instanceof HTMLTextAreaElement || field instanceof HTMLSelectElement)) throw new Error(`Field not found: ${name}`)
  const setter = Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field), 'value')?.set
  setter?.call(field, value)
  act(() => field.dispatchEvent(new Event('input', { bubbles: true })))
  act(() => field.dispatchEvent(new Event('change', { bubbles: true })))
}

beforeEach(() => {
  vi.clearAllMocks()
  mockMemoryService.getMemories.mockResolvedValue(success([seededMemory]))
  mockMemoryService.getMemory.mockResolvedValue(success(seededMemory))
  mockMemoryService.createMemory.mockImplementation(async (input: Omit<Memory, 'id' | 'createdAt' | 'updatedAt'>) => success({ ...input, id: 'memory-created', createdAt: '2026-01-02T00:00:00.000Z', updatedAt: '2026-01-02T00:00:00.000Z' }))
  mockMemoryService.updateMemory.mockImplementation(async (record: Memory) => success({ ...record, updatedAt: '2026-01-03T00:00:00.000Z' }))
  mockMemoryService.deleteMemory.mockResolvedValue(success(seededMemory.id))
  mockMemoryService.searchMemories.mockResolvedValue(success([seededMemory]))
  mockMemoryService.getMemoriesByCategory.mockResolvedValue(success([seededMemory]))
})

describe('Memory page', () => {
  it('loads records and filters them by category and search text', async () => {
    const view = mount()
    await flush()
    expect(mockMemoryService.getMemories).toHaveBeenCalledOnce()
    expect(view.container.textContent).toContain('Response preference')

    click(view.container, 'Projects')
    expect(view.container.textContent).toContain('No matching memories')
    click(view.container, 'All memories')
    input(view.container, 'Search memories', 'response')
    expect(view.container.textContent).toContain('Response preference')
    input(view.container, 'Search memories', 'no matching entry')
    expect(view.container.textContent).toContain('No matching memories')
    unmount(view)
  })

  it('creates a memory through the service and renders the returned record', async () => {
    const view = mount()
    await flush()
    click(view.container, 'Add memory')
    input(view.container, 'Title', 'Project context')
    input(view.container, 'Memory', 'Keep the launch scope small.')
    click(view.container, 'Save memory')
    await flush()

    expect(mockMemoryService.createMemory).toHaveBeenCalledWith(expect.objectContaining({ title: 'Project context', content: 'Keep the launch scope small.', category: 'Personal preferences' }))
    expect(view.container.textContent).toContain('Project context')
    expect(view.container.textContent).toContain('Memory saved.')
    unmount(view)
  })

  it('updates the selected existing record through the service', async () => {
    const view = mount()
    await flush()
    click(view.container, 'Edit Response preference')
    input(view.container, 'Title', 'Updated preference')
    click(view.container, 'Save changes')
    await flush()

    expect(mockMemoryService.updateMemory).toHaveBeenCalledWith(expect.objectContaining({ id: seededMemory.id, title: 'Updated preference', createdAt: seededMemory.createdAt }))
    expect(view.container.textContent).toContain('Updated preference')
    expect(view.container.textContent).toContain('Memory updated.')
    unmount(view)
  })

  it('confirms deletion and removes only the returned record', async () => {
    const view = mount()
    await flush()
    click(view.container, 'Delete Response preference')
    expect(view.container.querySelector('[aria-label="Delete memory"]')).not.toBeNull()
    click(view.container, 'Delete')
    await flush()

    expect(mockMemoryService.deleteMemory).toHaveBeenCalledWith(seededMemory.id)
    expect(view.container.textContent).toContain('No memories saved yet')
    expect(view.container.textContent).toContain('Memory deleted.')
    unmount(view)
  })

  it('keeps form open and reports a persistence failure', async () => {
    mockMemoryService.createMemory.mockResolvedValue({ ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'Storage full.', retryable: false } })
    const view = mount()
    await flush()
    click(view.container, 'Add memory')
    input(view.container, 'Title', 'Will not persist')
    input(view.container, 'Memory', 'Keep the form contents on failure.')
    click(view.container, 'Save memory')
    await flush()

    expect(view.container.querySelector('[aria-label="Add memory"]')).not.toBeNull()
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('Storage full.')
    unmount(view)
  })

  it('shows initial load failure and allows a successful retry', async () => {
    mockMemoryService.getMemories
      .mockRejectedValueOnce(new Error('Memory storage is unavailable.'))
      .mockResolvedValueOnce(success([seededMemory]))
    const view = mount()
    await flush()

    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('Memory storage is unavailable.')
    click(view.container, 'Retry loading')
    await flush()

    expect(mockMemoryService.getMemories).toHaveBeenCalledTimes(2)
    expect(view.container.textContent).toContain('Response preference')
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    unmount(view)
  })

  it('keeps the edit dialog open and suppresses success feedback when update fails', async () => {
    mockMemoryService.updateMemory.mockResolvedValue({ ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'Update could not be saved.', retryable: false } })
    const view = mount()
    await flush()
    click(view.container, 'Edit Response preference')
    input(view.container, 'Title', 'Changed but not saved')
    click(view.container, 'Save changes')
    await flush()

    expect(view.container.querySelector('[aria-label="Edit memory"]')).not.toBeNull()
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('Update could not be saved.')
    expect(view.container.querySelector('[role="status"]')).toBeNull()
    expect(view.container.textContent).toContain('Response preference')
    unmount(view)
  })

  it('keeps delete confirmation open and suppresses success feedback when delete fails', async () => {
    mockMemoryService.deleteMemory.mockResolvedValue({ ok: false, error: { code: 'STORAGE_UNAVAILABLE', message: 'Delete could not be saved.', retryable: false } })
    const view = mount()
    await flush()
    click(view.container, 'Delete Response preference')
    click(view.container, 'Delete')
    await flush()

    expect(view.container.querySelector('[aria-label="Delete memory"]')).not.toBeNull()
    expect(view.container.querySelector('[role="alert"]')?.textContent).toContain('Delete could not be saved.')
    expect(view.container.querySelector('[role="status"]')).toBeNull()
    expect(view.container.textContent).toContain('Response preference')
    unmount(view)
  })
})
