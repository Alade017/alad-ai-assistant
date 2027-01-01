import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Memory, NewMemory } from '../types/domain'
import { mockMemoryService } from './mockServices'
import type { StorageEnvelope } from './localStorageRepository'

const memoryKey = 'alad.user.records.memory'
const baseMemory: Memory = {
  id: 'memory-a',
  title: 'Writing style',
  content: 'Use brief, direct answers.',
  category: 'Personal preferences',
  source: 'User',
  createdAt: '2026-01-02T03:04:05.000Z',
  updatedAt: '2026-01-02T03:04:05.000Z',
}

const newMemory: NewMemory = {
  title: 'Active project',
  content: 'Building a local-first assistant.',
  category: 'Projects',
  source: 'User',
}

function storeEnvelope(value: unknown, schemaVersion = 2) {
  const envelope: StorageEnvelope<unknown> = { schemaVersion, updatedAt: new Date().toISOString(), value }
  localStorage.setItem(memoryKey, JSON.stringify(envelope))
}

beforeEach(() => {
  localStorage.clear()
})

describe('mock Memory service', () => {
  it('creates, retrieves, searches and filters validated records', async () => {
    const created = await mockMemoryService.createMemory(newMemory)
    expect(created.ok).toBe(true)
    if (!created.ok) return
    expect(created.data).toMatchObject(newMemory)
    expect(created.data.id).toBeTruthy()
    expect(created.data.createdAt).toBe(created.data.updatedAt)

    const all = await mockMemoryService.getMemories()
    const byId = await mockMemoryService.getMemory(created.data.id)
    const search = await mockMemoryService.searchMemories('local-first')
    const category = await mockMemoryService.getMemoriesByCategory('Projects')

    expect(all.ok && all.data.map((item) => item.id)).toEqual([created.data.id])
    expect(byId.ok && byId.data?.id).toBe(created.data.id)
    expect(search.ok && search.data.map((item) => item.id)).toEqual([created.data.id])
    expect(category.ok && category.data.map((item) => item.id)).toEqual([created.data.id])
  })

  it('rejects invalid titles, content and categories without writing records', async () => {
    const emptyTitle = await mockMemoryService.createMemory({ ...newMemory, title: '  ' })
    const emptyContent = await mockMemoryService.createMemory({ ...newMemory, content: '  ' })
    const invalidMemoryCategory = await mockMemoryService.createMemory({ ...newMemory, category: 'Not a category' as Memory['category'] })
    const invalidCategory = await mockMemoryService.getMemoriesByCategory('Not a category' as Memory['category'])

    expect(emptyTitle.ok).toBe(false)
    expect(emptyContent.ok).toBe(false)
    expect(invalidMemoryCategory.ok).toBe(false)
    expect(invalidCategory.ok).toBe(false)
    expect(localStorage.getItem(memoryKey)).toBeNull()
  })

  it('searches title, content and category through the service operation', async () => {
    storeEnvelope([baseMemory, { ...baseMemory, id: 'memory-b', title: 'Project', category: 'Projects', content: 'Ship the first release.' }])

    const titleSearch = await mockMemoryService.searchMemories('writing style')
    const contentSearch = await mockMemoryService.searchMemories('first release')
    const categorySearch = await mockMemoryService.searchMemories('projects')

    expect(titleSearch.ok && titleSearch.data.map((item) => item.id)).toEqual(['memory-a'])
    expect(contentSearch.ok && contentSearch.data.map((item) => item.id)).toEqual(['memory-b'])
    expect(categorySearch.ok && categorySearch.data.map((item) => item.id)).toEqual(['memory-b'])
  })

  it('updates one record, preserves createdAt, advances updatedAt, and deletes only the selected ID', async () => {
    storeEnvelope([baseMemory, { ...baseMemory, id: 'memory-b', title: 'Other memory', category: 'General knowledge' }])
    const before = Date.now()
    const update = await mockMemoryService.updateMemory({ ...baseMemory, title: 'Updated writing style' })
    expect(update.ok).toBe(true)
    if (!update.ok) return
    expect(update.data.title).toBe('Updated writing style')
    expect(update.data.createdAt).toBe(baseMemory.createdAt)
    expect(Date.parse(update.data.updatedAt)).toBeGreaterThanOrEqual(before)

    const deletion = await mockMemoryService.deleteMemory('memory-a')
    const remaining = await mockMemoryService.getMemories()
    expect(deletion.ok).toBe(true)
    expect(remaining.ok && remaining.data.map((item) => item.id)).toEqual(['memory-b'])
  })

  it('migrates valid version-one records and prevents duplicate IDs', async () => {
    const legacy = { ...baseMemory }
    storeEnvelope([legacy, { ...legacy }], 1)

    const first = await mockMemoryService.getMemories()
    const second = await mockMemoryService.getMemories()
    expect(first.ok && first.data).toHaveLength(1)
    expect(second.ok && second.data.map((item) => item.id)).toEqual(['memory-a'])
    const persisted = JSON.parse(localStorage.getItem(memoryKey) ?? '{}') as StorageEnvelope<Memory[]>
    expect(persisted.schemaVersion).toBe(2)
    expect(persisted.value).toHaveLength(1)
  })

  it('rejects conflicting duplicate IDs in legacy data and preserves the original plus backup', async () => {
    const conflicting = [baseMemory, { ...baseMemory, content: 'Different content for the same ID.' }]
    const originalRaw = JSON.stringify({ schemaVersion: 1, updatedAt: new Date().toISOString(), value: conflicting })
    localStorage.setItem(memoryKey, originalRaw)

    const result = await mockMemoryService.getMemories()
    const backupKey = Object.keys(localStorage).find((key) => key.startsWith(`${memoryKey}.corrupt.`))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('CORRUPT_STORAGE')
    expect(localStorage.getItem(memoryKey)).toBe(originalRaw)
    expect(backupKey).toBeTruthy()
    expect(localStorage.getItem(backupKey!)).toBe(originalRaw)
  })

  it('reports migration write failure without replacing the original legacy payload', async () => {
    const originalRaw = JSON.stringify([{ id: 'legacy-write-failure', title: 'Legacy', content: 'Do not lose this.' }])
    localStorage.setItem(memoryKey, originalRaw)
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === memoryKey && String(value).includes('schemaVersion')) throw new DOMException('quota', 'QuotaExceededError')
      return originalSetItem.call(this, key, value)
    })

    const result = await mockMemoryService.getMemories()
    setItemSpy.mockRestore()

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('STORAGE_UNAVAILABLE')
    expect(localStorage.getItem(memoryKey)).toBe(originalRaw)
    expect(JSON.parse(localStorage.getItem(memoryKey) ?? 'null')).toEqual(JSON.parse(originalRaw))
  })

  it('preserves and reports an unsupported future schema version', async () => {
    const unsupportedRaw = JSON.stringify({ schemaVersion: 3, updatedAt: new Date().toISOString(), value: [baseMemory] })
    localStorage.setItem(memoryKey, unsupportedRaw)

    const result = await mockMemoryService.getMemories()
    const backupKey = Object.keys(localStorage).find((key) => key.startsWith(`${memoryKey}.corrupt.`))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('CORRUPT_STORAGE')
    expect(localStorage.getItem(memoryKey)).toBe(unsupportedRaw)
    expect(localStorage.getItem(backupKey!)).toBe(unsupportedRaw)
  })

  it('migrates legacy records with absent category and timestamps without losing content', async () => {
    const legacy = [{ id: 'old-memory', title: 'Old preference', content: 'Preserve this content.' }]
    localStorage.setItem(memoryKey, JSON.stringify(legacy))

    const loaded = await mockMemoryService.getMemories()
    expect(loaded.ok).toBe(true)
    if (loaded.ok) {
      expect(loaded.data[0]).toMatchObject({
        id: 'old-memory',
        title: 'Old preference',
        content: 'Preserve this content.',
        category: 'General knowledge',
        source: 'Imported',
      })
      expect(Number.isFinite(Date.parse(loaded.data[0].createdAt))).toBe(true)
      expect(loaded.data[0].updatedAt).toBe(loaded.data[0].createdAt)
    }
  })

  it('preserves invalid current-schema records in the corrupt backup and reports corruption', async () => {
    const invalid = { ...baseMemory, category: 'Unsupported category' }
    storeEnvelope([invalid])

    const result = await mockMemoryService.getMemories()

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('CORRUPT_STORAGE')
    expect(localStorage.getItem(memoryKey)).not.toBeNull()
    const backupKey = Object.keys(localStorage).find((key) => key.startsWith(`${memoryKey}.corrupt.`))
    expect(backupKey).toBeTruthy()
    expect(JSON.parse(localStorage.getItem(backupKey!) ?? 'null')).not.toBeNull()
  })

  it('reports persistence failure instead of returning a created record', async () => {
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === memoryKey) throw new DOMException('quota', 'QuotaExceededError')
      return originalSetItem.call(this, key, value)
    })

    const result = await mockMemoryService.createMemory(newMemory)
    setItemSpy.mockRestore()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('STORAGE_UNAVAILABLE')
  })

  it('does not report update success when persistence fails', async () => {
    storeEnvelope([baseMemory])
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === memoryKey) throw new DOMException('quota', 'QuotaExceededError')
      return originalSetItem.call(this, key, value)
    })

    const result = await mockMemoryService.updateMemory({ ...baseMemory, title: 'Not persisted' })
    setItemSpy.mockRestore()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('STORAGE_UNAVAILABLE')
  })

  it('does not report delete success when persistence fails', async () => {
    storeEnvelope([baseMemory])
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === memoryKey) throw new DOMException('quota', 'QuotaExceededError')
      return originalSetItem.call(this, key, value)
    })

    const result = await mockMemoryService.deleteMemory(baseMemory.id)
    setItemSpy.mockRestore()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('STORAGE_UNAVAILABLE')
    expect(localStorage.getItem(memoryKey)).not.toBeNull()
  })

  it('preserves malformed JSON in the repository corruption backup', async () => {
    const corruptRaw = '{not valid memory json'
    localStorage.setItem(memoryKey, corruptRaw)

    const result = await mockMemoryService.getMemories()
    const backupKey = Object.keys(localStorage).find((key) => key.startsWith(`${memoryKey}.corrupt.`))

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('CORRUPT_STORAGE')
    expect(localStorage.getItem(memoryKey)).toBe(corruptRaw)
    expect(localStorage.getItem(backupKey!)).toBe(corruptRaw)
  })
  it('does not overwrite an existing corrupt backup when a generated key collides', async () => {
    const invalid = { ...baseMemory, category: 'Unsupported category' }
    const originalRaw = JSON.stringify({ schemaVersion: 2, updatedAt: new Date().toISOString(), value: [invalid] })
    const collisionKey = `${memoryKey}.corrupt.123.00000000-0000-4000-8000-000000000001`
    localStorage.setItem(memoryKey, originalRaw)
    localStorage.setItem(collisionKey, 'previous recovery payload')
    const dateSpy = vi.spyOn(Date, 'now').mockReturnValue(123)
    const uuidSpy = vi.spyOn(crypto, 'randomUUID').mockReturnValue('00000000-0000-4000-8000-000000000001')

    const result = await mockMemoryService.getMemories()

    dateSpy.mockRestore()
    uuidSpy.mockRestore()
    const backupKeys = Object.keys(localStorage).filter((key) => key.startsWith(`${memoryKey}.corrupt.`))
    const matchingBackup = backupKeys.find((key) => localStorage.getItem(key) === originalRaw)

    expect(result.ok).toBe(false)
    expect(localStorage.getItem(collisionKey)).toBe('previous recovery payload')
    expect(matchingBackup).toBeTruthy()
    expect(matchingBackup).not.toBe(collisionKey)
    expect(localStorage.getItem(memoryKey)).toBe(originalRaw)
  })

  it('reuses the existing backup on repeated reads of the same corrupt payload', async () => {
    const invalid = { ...baseMemory, category: 'Unsupported category' }
    const originalRaw = JSON.stringify({ schemaVersion: 2, updatedAt: new Date().toISOString(), value: [invalid] })
    localStorage.setItem(memoryKey, originalRaw)

    const first = await mockMemoryService.getMemories()
    const second = await mockMemoryService.getMemories()
    const backupKeys = Object.keys(localStorage).filter((key) => key.startsWith(`${memoryKey}.corrupt.`))

    expect(first.ok).toBe(false)
    expect(second.ok).toBe(false)
    expect(backupKeys).toHaveLength(1)
    expect(localStorage.getItem(backupKeys[0])).toBe(originalRaw)
    expect(localStorage.getItem(memoryKey)).toBe(originalRaw)
  })

  it('does not replace corrupt source data when its recovery backup cannot be written', async () => {
    const corruptRaw = '{invalid memory payload'
    localStorage.setItem(memoryKey, corruptRaw)
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key.startsWith(`${memoryKey}.corrupt.`)) throw new DOMException('quota', 'QuotaExceededError')
      return originalSetItem.call(this, key, value)
    })

    const result = await mockMemoryService.getMemories()
    setItemSpy.mockRestore()

    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('CORRUPT_STORAGE')
    expect(localStorage.getItem(memoryKey)).toBe(corruptRaw)
    expect(Object.keys(localStorage).some((key) => key.startsWith(`${memoryKey}.corrupt.`))).toBe(false)
  })

})
