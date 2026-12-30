import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ConversationManagerState } from '../services/conversationManager'

const mockManager = vi.hoisted(() => ({
  getSnapshot: vi.fn(),
  subscribe: vi.fn(),
  load: vi.fn(),
  rename: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  open: vi.fn(),
  send: vi.fn(),
  retry: vi.fn(),
  cancel: vi.fn(),
}))

vi.mock('../services/conversationManager', () => ({ conversationManager: mockManager }))

import { Assistant } from './Assistant'
import { Conversations } from './Conversations'

const state: ConversationManagerState = {
  conversations: [{ id: 'c1', title: 'Review thread', updatedAt: new Date().toISOString(), messages: [] }],
  activeId: 'c1',
  interactionByConversation: {},
  errorByConversation: {},
  failedTextByConversation: {},
  loading: false,
}

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

function mount(element: React.ReactNode) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => root.render(element))
  return { container, root }
}

function unmount({ container, root }: { container: HTMLDivElement; root: Root }) {
  act(() => root.unmount())
  container.remove()
}

function click(container: HTMLElement, buttonName: string) {
  const button = [...container.querySelectorAll('button')].find((item) => item.textContent?.trim() === buttonName || item.getAttribute('aria-label') === buttonName)
  if (!button) throw new Error(`Button not found: ${buttonName}`)
  act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })))
}

function renderRenamePage(page: 'assistant' | 'conversations') {
  return mount(page === 'assistant'
    ? createElement(Assistant)
    : createElement(MemoryRouter, null, createElement(Conversations)))
}

beforeEach(() => {
  vi.clearAllMocks()
  mockManager.getSnapshot.mockReturnValue(state)
  mockManager.subscribe.mockImplementation((listener: (next: ConversationManagerState) => void) => {
    listener(state)
    return () => {}
  })
  mockManager.load.mockResolvedValue(true)
  mockManager.rename.mockResolvedValue(true)
})

describe('conversation rename dialogs', () => {
  it.each(['assistant', 'conversations'] as const)('%s closes after a successful rename', async (page) => {
    const mounted = renderRenamePage(page)
    click(mounted.container, page === 'assistant' ? 'Rename Review thread' : 'Rename')
    expect(mounted.container.querySelector('[role="dialog"][aria-label="Rename conversation"]')).not.toBeNull()

    await act(async () => {
      click(mounted.container, 'Save')
      await Promise.resolve()
    })

    expect(mockManager.rename).toHaveBeenCalledWith('c1', 'Review thread')
    expect(mounted.container.querySelector('[role="dialog"][aria-label="Rename conversation"]')).toBeNull()
    unmount(mounted)
  })

  it.each(['assistant', 'conversations'] as const)('%s retains the dialog and reports a failed rename', async (page) => {
    mockManager.rename.mockResolvedValue(false)
    const mounted = renderRenamePage(page)
    click(mounted.container, page === 'assistant' ? 'Rename Review thread' : 'Rename')

    await act(async () => {
      click(mounted.container, 'Save')
      await Promise.resolve()
    })

    expect(mounted.container.querySelector('[role="dialog"][aria-label="Rename conversation"]')).not.toBeNull()
    expect(mounted.container.querySelector('[role="alert"]')?.textContent).toContain('could not be renamed')
    unmount(mounted)
  })

  it.each(['assistant', 'conversations'] as const)('%s disables rename controls while a save is pending', async (page) => {
    let resolveRename!: (result: boolean) => void
    mockManager.rename.mockReturnValue(new Promise<boolean>((resolve) => { resolveRename = resolve }))
    const mounted = renderRenamePage(page)
    click(mounted.container, page === 'assistant' ? 'Rename Review thread' : 'Rename')
    click(mounted.container, 'Save')

    const saveButton = [...mounted.container.querySelectorAll('button')].find((item) => item.textContent?.includes('Saving'))
    expect(saveButton?.disabled).toBe(true)
    expect(mockManager.rename).toHaveBeenCalledTimes(1)

    await act(async () => {
      resolveRename(true)
      await Promise.resolve()
    })
    unmount(mounted)
  })
})
