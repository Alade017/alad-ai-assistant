import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage, Conversation } from '../types/conversation'
import { isChatMessageArray } from '../types/conversation'
import { mockConversationService, mockMessageService } from './mockAdapters'
import type { StorageEnvelope } from './localStorageRepository'

const conversationKey = 'alad.user.records.conversations'
const messageKey = 'alad.user.records.messages'
const journalKey = 'alad.user.session.conversation-deletion'

function storeEnvelope<T>(key: string, value: T) {
  const envelope: StorageEnvelope<T> = { schemaVersion: 1, updatedAt: new Date().toISOString(), value }
  localStorage.setItem(key, JSON.stringify(envelope))
}

const conversation: Conversation = {
  id: 'conversation-test',
  title: 'Legacy thread',
  updatedAt: new Date().toISOString(),
  messages: [],
}

const message: ChatMessage = {
  id: 'message-test',
  role: 'user',
  content: 'old embedded content',
  timestamp: '2026-12-01T10:00:00.000Z',
}

beforeEach(() => {
  localStorage.clear()
})

describe('conversation storage adapters', () => {
  it('migrates embedded legacy history once and does not duplicate it on repeated loads', async () => {
    const legacyConversation = { ...conversation, messages: [message] }
    localStorage.setItem(conversationKey, JSON.stringify([legacyConversation]))

    const first = await mockConversationService.getConversations()
    expect(first.ok).toBe(true)
    if (!first.ok) return
    expect(first.data[0].messages).toHaveLength(1)
    expect(first.data[0].messages[0].conversationId).toBe(conversation.id)

    const second = await mockConversationService.getConversations()
    expect(second.ok).toBe(true)
    if (!second.ok) return
    expect(second.data[0].messages).toHaveLength(1)

    const persistedMessages = await mockMessageService.getMessages(conversation.id)
    expect(persistedMessages.ok).toBe(true)
    if (persistedMessages.ok) expect(persistedMessages.data.map((entry) => entry.id)).toEqual(['message-test'])

    const storedConversation = JSON.parse(localStorage.getItem(conversationKey) ?? '{}') as StorageEnvelope<Conversation[]>
    expect(storedConversation.value[0].messages).toEqual([])
  })

  it('preserves embedded history and the original record when migration persistence fails', async () => {
    const rawLegacy = JSON.stringify([{ ...conversation, messages: [message] }])
    localStorage.setItem(conversationKey, rawLegacy)
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === messageKey) throw new DOMException('quota', 'QuotaExceededError')
      return originalSetItem.call(this, key, value)
    })

    const loaded = await mockConversationService.getConversations()
    setItemSpy.mockRestore()

    expect(loaded.ok).toBe(true)
    if (loaded.ok) expect(loaded.data[0].messages.map((entry) => entry.content)).toEqual(['old embedded content'])
    expect(localStorage.getItem(conversationKey)).toBe(rawLegacy)
    expect(localStorage.getItem(messageKey)).toBeNull()
  })

  it('retains the conversation and associated messages when the conversation delete write fails', async () => {
    storeEnvelope(conversationKey, [conversation])
    storeEnvelope(messageKey, [{ ...message, conversationId: conversation.id }])
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === conversationKey) throw new DOMException('quota', 'QuotaExceededError')
      return originalSetItem.call(this, key, value)
    })

    const deletion = await mockConversationService.deleteConversation(conversation.id)
    setItemSpy.mockRestore()

    expect(deletion.ok).toBe(false)
    const conversations = await mockConversationService.getConversations()
    const messages = await mockMessageService.getMessages(conversation.id)
    expect(conversations.ok && conversations.data.some((item) => item.id === conversation.id)).toBe(true)
    expect(messages.ok && messages.data.some((item) => item.id === message.id)).toBe(true)
    expect(localStorage.getItem(journalKey)).toBeNull()
  })

  it('does not mutate conversation or message records when the deletion journal cannot be written', async () => {
    storeEnvelope(conversationKey, [conversation])
    storeEnvelope(messageKey, [{ ...message, conversationId: conversation.id }])
    const originalConversationRecord = localStorage.getItem(conversationKey)
    const originalMessageRecord = localStorage.getItem(messageKey)
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === journalKey) throw new DOMException('quota', 'QuotaExceededError')
      return originalSetItem.call(this, key, value)
    })

    const deletion = await mockConversationService.deleteConversation(conversation.id)
    setItemSpy.mockRestore()

    expect(deletion.ok).toBe(false)
    expect(localStorage.getItem(conversationKey)).toBe(originalConversationRecord)
    expect(localStorage.getItem(messageKey)).toBe(originalMessageRecord)
    expect(localStorage.getItem(journalKey)).toBeNull()
  })

  it('recovers original records after journal commit and rollback writes fail', async () => {
    storeEnvelope(conversationKey, [conversation])
    storeEnvelope(messageKey, [{ ...message, conversationId: conversation.id }])
    const originalSetItem = Storage.prototype.setItem
    let conversationWrites = 0
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === journalKey) {
        const status = (JSON.parse(value) as StorageEnvelope<{ status: string }>).value.status
        if (status === 'committed') throw new DOMException('quota', 'QuotaExceededError')
      }
      if (key === conversationKey) {
        conversationWrites += 1
        if (conversationWrites === 2) throw new DOMException('quota', 'QuotaExceededError')
      }
      return originalSetItem.call(this, key, value)
    })

    const deletion = await mockConversationService.deleteConversation(conversation.id)
    setItemSpy.mockRestore()

    expect(deletion.ok).toBe(false)
    const pendingJournal = JSON.parse(localStorage.getItem(journalKey) ?? '{}') as StorageEnvelope<{ status: string }>
    expect(pendingJournal.value.status).toBe('pending')

    const recoveredConversations = await mockConversationService.getConversations()
    const recoveredMessages = await mockMessageService.getMessages(conversation.id)
    expect(recoveredConversations.ok && recoveredConversations.data.some((item) => item.id === conversation.id)).toBe(true)
    expect(recoveredMessages.ok && recoveredMessages.data.some((item) => item.id === message.id)).toBe(true)
    expect(localStorage.getItem(journalKey)).toBeNull()
  })

  it('does not remove associated messages if conversation deletion cannot persist message cleanup', async () => {
    storeEnvelope(conversationKey, [conversation])
    storeEnvelope(messageKey, [{ ...message, conversationId: conversation.id }])
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === messageKey && !String(value).includes('old embedded content')) {
        throw new DOMException('quota', 'QuotaExceededError')
      }
      return originalSetItem.call(this, key, value)
    })

    const deletion = await mockConversationService.deleteConversation(conversation.id)
    setItemSpy.mockRestore()

    expect(deletion.ok).toBe(false)
    const conversations = await mockConversationService.getConversations()
    const messages = await mockMessageService.getMessages(conversation.id)
    expect(conversations.ok && conversations.data.some((item) => item.id === conversation.id)).toBe(true)
    expect(messages.ok && messages.data.some((item) => item.id === message.id)).toBe(true)
    expect(localStorage.getItem(journalKey)).toBeNull()
  })

  it('does not report message persistence success when writing fails', async () => {
    storeEnvelope(conversationKey, [conversation])
    const originalSetItem = Storage.prototype.setItem
    const setItemSpy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(function (this: Storage, key: string, value: string) {
      if (key === messageKey) throw new DOMException('quota', 'QuotaExceededError')
      return originalSetItem.call(this, key, value)
    })

    const result = await mockMessageService.saveMessage({ ...message, conversationId: conversation.id })
    setItemSpy.mockRestore()
    expect(result.ok).toBe(false)
    if (!result.ok) expect(result.error.code).toBe('STORAGE_UNAVAILABLE')
  })

  it('rejects malformed message records before they reach Assistant rendering', () => {
    expect(isChatMessageArray([{ ...message, content: { unsafe: true } }])).toBe(false)
    expect(isChatMessageArray([{ ...message, role: 'admin' }])).toBe(false)
    expect(isChatMessageArray([{ ...message, timestamp: null }])).toBe(false)
    expect(isChatMessageArray([{ ...message, id: ' ' }])).toBe(false)
    expect(isChatMessageArray([{ ...message, conversationId: '' }])).toBe(false)
    expect(isChatMessageArray([{ ...message, status: 'queued' }])).toBe(false)
    expect(isChatMessageArray([{ ...message, timestamp: 'not-a-date' }])).toBe(false)
  })
})
