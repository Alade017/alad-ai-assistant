import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Note } from '../types/domain'
import { success } from '../services/result'

const mockNotesService = vi.hoisted(() => ({
  getNotes: vi.fn(),
  createNote: vi.fn(),
  updateNote: vi.fn(),
  deleteNote: vi.fn(),
}))

vi.mock('../services/serviceRegistry', () => ({ services: { notes: mockNotesService } }))

import { Notes } from './Notes'

;(globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true

const firstNote: Note = {
  id: 'note-first',
  title: 'First note',
  content: 'First note content',
  category: 'Work',
  tags: [],
  pinned: false,
  updatedAt: '2027-01-01T10:00:00.000Z',
}

const secondNote: Note = {
  id: 'note-second',
  title: 'Second note',
  content: 'Second note content',
  category: 'Work',
  tags: [],
  pinned: false,
  updatedAt: '2027-01-01T11:00:00.000Z',
}

function mount() {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  act(() => root.render(createElement(Notes)))
  return { container, root }
}

function unmount(view: { container: HTMLDivElement; root: Root }) {
  act(() => view.root.unmount())
  view.container.remove()
}

async function flush() {
  await act(async () => { await Promise.resolve(); await Promise.resolve() })
}

function click(container: HTMLElement, label: string) {
  const button = [...container.querySelectorAll('button')].find((item) => item.getAttribute('aria-label') === label || item.textContent?.trim().startsWith(label))
  if (!button) throw new Error('Button not found: ' + label)
  act(() => button.dispatchEvent(new MouseEvent('click', { bubbles: true })))
}

beforeEach(() => {
  vi.clearAllMocks()
  mockNotesService.getNotes.mockResolvedValue(success([firstNote]))
  mockNotesService.createNote.mockImplementation(async (input: Omit<Note, 'id'>) => success({ ...input, id: 'note-created' }))
  mockNotesService.updateNote.mockImplementation(async (note: Note) => success(note))
  mockNotesService.deleteNote.mockImplementation(async (id: string) => success(id))
})

describe('Notes page', () => {
  it('keeps the page mounted and shows an empty state after deleting the final note', async () => {
    const view = mount()
    await flush()

    click(view.container, 'Delete note')
    await flush()

    expect(mockNotesService.deleteNote).toHaveBeenCalledWith(firstNote.id)
    expect(view.container.textContent).toContain('Your notes, in one place')
    expect(view.container.textContent).toContain('Create a note')
    expect(view.container.querySelector('[aria-label="Note title"]')).toBeNull()
    expect(view.container.querySelector('[role="alert"]')).toBeNull()
    unmount(view)
  })

  it('selects the next available note after deleting the selected note', async () => {
    mockNotesService.getNotes.mockResolvedValue(success([firstNote, secondNote]))
    const view = mount()
    await flush()

    click(view.container, 'Delete note')
    await flush()

    expect(view.container.textContent).toContain('Second note')
    expect(view.container.querySelector<HTMLInputElement>('[aria-label="Note title"]')?.value).toBe('Second note')
    unmount(view)
  })

  it('shows a distinct message when search has no matching notes', async () => {
    const view = mount()
    await flush()
    const search = view.container.querySelector<HTMLInputElement>('[aria-label="Search notes"]')
    if (!search) throw new Error('Search input not found')
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
    setter?.call(search, 'missing note')
    act(() => search.dispatchEvent(new Event('input', { bubbles: true })))
    act(() => search.dispatchEvent(new Event('change', { bubbles: true })))

    expect(view.container.textContent).toContain('No notes match your search.')
    unmount(view)
  })
})
