import { describe, expect, it } from 'vitest'
import type { AIStreamEvent, AIStreamRequest, ChatMessage, Conversation } from '../types/conversation'
import { ConversationManager as Manager } from './conversationManager'
import type { ServiceResult } from './result'
import { success, failure } from './result'

const stamp = () => new Date().toISOString()

function makeHarness(streamer: (requestId: string, signal?: AbortSignal) => AsyncIterable<AIStreamEvent>) {
  let conversations: Conversation[] = [{ id: 'c1', title: 'Conversation', updatedAt: stamp(), messages: [] }, { id: 'c2', title: 'Other', updatedAt: stamp(), messages: [] }]
  let messages: ChatMessage[] = []
  const cancelled: string[] = []
  const streamRequests: AIStreamRequest[] = []
  let nextStream = streamer
  let cancelHandler: (requestId: string) => void = () => {}

  const serviceSet = {
    conversations: {
      async getConversations(): Promise<ServiceResult<Conversation[]>> {
        return success(conversations.map((conversation) => ({ ...conversation, messages: messages.filter((message) => message.conversationId === conversation.id) })))
      },
      async getConversation(id: string): Promise<ServiceResult<Conversation | null>> {
        const found = conversations.find((conversation) => conversation.id === id)
        return success(found ? { ...found, messages: messages.filter((message) => message.conversationId === id) } : null)
      },
      async createConversation(title: string): Promise<ServiceResult<Conversation>> {
        const created = { id: `c${Date.now()}`, title, updatedAt: stamp(), messages: [] }
        conversations = [created, ...conversations]
        return success(created)
      },
      async updateConversation(conversation: Conversation): Promise<ServiceResult<Conversation>> {
        conversations = conversations.map((item) => item.id === conversation.id ? { ...conversation, messages: [] } : item)
        return success(conversation)
      },
      async deleteConversation(id: string): Promise<ServiceResult<string>> {
        conversations = conversations.filter((item) => item.id !== id)
        messages = messages.filter((message) => message.conversationId !== id)
        return success(id)
      },
    },
    messages: {
      async getMessages(conversationId: string): Promise<ServiceResult<ChatMessage[]>> {
        return success(messages.filter((message) => message.conversationId === conversationId))
      },
      async saveMessage(message: ChatMessage): Promise<ServiceResult<ChatMessage>> {
        messages = [message, ...messages.filter((item) => item.id !== message.id)]
        return success(message)
      },
      async updateMessage(message: ChatMessage): Promise<ServiceResult<ChatMessage>> {
        messages = messages.map((item) => item.id === message.id ? message : item)
        return success(message)
      },
      async deleteMessage(id: string): Promise<ServiceResult<string>> {
        messages = messages.filter((item) => item.id !== id)
        return success(id)
      },
    },
    ai: {
      async *stream(request: AIStreamRequest, signal?: AbortSignal) {
        streamRequests.push(request)
        yield* nextStream(request.requestId ?? '', signal)
      },
      async cancel(requestId: string): Promise<ServiceResult<null>> {
        cancelled.push(requestId)
        cancelHandler(requestId)
        return success(null)
      },
    },
  }

  const manager = new Manager(serviceSet)
  return {
    manager,
    cancelled,
    streamRequests,
    setCancelHandler: (handler: (requestId: string) => void) => { cancelHandler = handler },
    getMessages: (conversationId: string) => messages.filter((message) => message.conversationId === conversationId),
    setStreamer: (stream: typeof nextStream) => { nextStream = stream },
  }
}

async function* immediateSuccess(requestId: string): AsyncGenerator<AIStreamEvent> {
  yield { type: 'started', messageId: requestId }
  yield { type: 'chunk', messageId: requestId, content: 'Answer' }
  yield { type: 'complete', messageId: requestId }
}

describe('ConversationManager', () => {
  it('persists cancellation on the correct assistant message and ignores late events', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    const harness = makeHarness(async function* (requestId) {
      yield { type: 'started', messageId: requestId }
      await gate
      yield { type: 'chunk', messageId: requestId, content: 'late chunk' }
      yield { type: 'complete', messageId: requestId }
    })
    harness.setCancelHandler(() => release())

    await harness.manager.load()
    const send = harness.manager.send('c1', 'hello')
    await new Promise((resolve) => setTimeout(resolve, 0))
    const assistant = harness.getMessages('c1').find((message) => message.role === 'assistant')
    expect(assistant).toBeDefined()
    const active = harness.manager.getSnapshot().interactionByConversation.c1
    expect(['preparing', 'streaming']).toContain(active)

    const activeId = (harness.manager as unknown as { activeStreams: Map<string, { requestId: string }> }).activeStreams.get('c1')?.requestId
    expect(activeId).toBeTruthy()
    const cancel = await harness.manager.cancel('c1')
    expect(cancel).toBe(true)
    expect(harness.cancelled).toContain(activeId)
    release()
    await send

    const saved = harness.getMessages('c1').find((message) => message.id === assistant?.id)
    expect(saved?.status).toBe('cancelled')
    expect(saved?.content).not.toContain('late chunk')
  })

  it('cancels while the assistant placeholder write is pending and never starts AI', async () => {
    let releaseWrite!: () => void
    let assistantWriteStarted!: () => void
    const writeGate = new Promise<void>((resolve) => { releaseWrite = resolve })
    const started = new Promise<void>((resolve) => { assistantWriteStarted = resolve })
    const harness = makeHarness((requestId) => immediateSuccess(requestId))
    await harness.manager.load()
    const serviceSet = (harness.manager as unknown as { serviceSet: { messages: { saveMessage: (message: ChatMessage) => Promise<ServiceResult<ChatMessage>> } } }).serviceSet
    const originalSave = serviceSet.messages.saveMessage
    serviceSet.messages.saveMessage = async (message) => {
      if (message.role === 'assistant') {
        assistantWriteStarted()
        await writeGate
      }
      return originalSave(message)
    }

    const send = harness.manager.send('c1', 'cancel while preparing')
    await started
    const cancellation = harness.manager.cancel('c1')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('cancelled')
    releaseWrite()

    expect(await cancellation).toBe(true)
    expect(await send).toBe(false)
    expect(harness.streamRequests).toHaveLength(0)
    expect(harness.getMessages('c1').filter((message) => message.role === 'assistant').map((message) => message.status)).toEqual(['cancelled'])
    expect((harness.manager as unknown as { activeStreams: Map<string, unknown> }).activeStreams.has('c1')).toBe(false)
    expect((harness.manager as unknown as { sendLocks: Map<string, unknown> }).sendLocks.has('c1')).toBe(false)
  })

  it('cancels during a pending user-message write before starting the provider', async () => {
    let releaseWrite!: () => void
    let userWriteStarted!: () => void
    const writeGate = new Promise<void>((resolve) => { releaseWrite = resolve })
    const started = new Promise<void>((resolve) => { userWriteStarted = resolve })
    const harness = makeHarness((requestId) => immediateSuccess(requestId))
    await harness.manager.load()
    const serviceSet = (harness.manager as unknown as { serviceSet: { messages: { saveMessage: (message: ChatMessage) => Promise<ServiceResult<ChatMessage>> } } }).serviceSet
    const originalSave = serviceSet.messages.saveMessage
    serviceSet.messages.saveMessage = async (message) => {
      if (message.role === 'user') {
        userWriteStarted()
        await writeGate
      }
      return originalSave(message)
    }

    const send = harness.manager.send('c1', 'cancel pending user write')
    await started
    const cancellation = harness.manager.cancel('c1')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('cancelled')
    releaseWrite()

    expect(await cancellation).toBe(true)
    expect(await send).toBe(false)
    expect(harness.getMessages('c1').filter((message) => message.role === 'user')).toHaveLength(1)
    expect(harness.streamRequests).toHaveLength(0)
  })

  it('deletes a conversation after cancelling a request in preparation', async () => {
    let releaseWrite!: () => void
    let assistantWriteStarted!: () => void
    const writeGate = new Promise<void>((resolve) => { releaseWrite = resolve })
    const started = new Promise<void>((resolve) => { assistantWriteStarted = resolve })
    const harness = makeHarness((requestId) => immediateSuccess(requestId))
    await harness.manager.load()
    const serviceSet = (harness.manager as unknown as { serviceSet: { messages: { saveMessage: (message: ChatMessage) => Promise<ServiceResult<ChatMessage>> } } }).serviceSet
    const originalSave = serviceSet.messages.saveMessage
    serviceSet.messages.saveMessage = async (message) => {
      if (message.role === 'assistant') {
        assistantWriteStarted()
        await writeGate
      }
      return originalSave(message)
    }

    const send = harness.manager.send('c1', 'delete during preparation')
    await started
    let deletionSettled = false
    const deletion = harness.manager.delete('c1').then((result) => { deletionSettled = true; return result })
    await Promise.resolve()
    expect(deletionSettled).toBe(false)
    releaseWrite()

    expect(await deletion).toBe(true)
    await send
    expect(harness.manager.getSnapshot().conversations.some((conversation) => conversation.id === 'c1')).toBe(false)
    expect(harness.getMessages('c1')).toHaveLength(0)
    expect(harness.streamRequests).toHaveLength(0)
  })

  it('deletes a streaming conversation only after cancelling its active request', async () => {
    let releaseStream!: () => void
    let streamStarted!: () => void
    const started = new Promise<void>((resolve) => { streamStarted = resolve })
    const harness = makeHarness(async function* (requestId) {
      streamStarted()
      await new Promise<void>((resolve) => { releaseStream = resolve })
      yield { type: 'chunk', messageId: requestId, content: 'must not be saved' }
    })
    harness.setCancelHandler(() => releaseStream())
    await harness.manager.load()
    const send = harness.manager.send('c1', 'delete during streaming')
    await started

    expect(await harness.manager.delete('c1')).toBe(true)
    await send
    expect(harness.manager.getSnapshot().conversations.some((conversation) => conversation.id === 'c1')).toBe(false)
    expect(harness.getMessages('c1')).toHaveLength(0)
  })

  it('keeps cancellation persisted when an earlier assistant write is still in flight', async () => {
    let releaseWrite!: () => void
    let writeStarted!: () => void
    const writeGate = new Promise<void>((resolve) => { releaseWrite = resolve })
    const started = new Promise<void>((resolve) => { writeStarted = resolve })
    const harness = makeHarness(async function* (requestId) {
      yield { type: 'chunk', messageId: requestId, content: 'partial' }
      yield { type: 'complete', messageId: requestId }
    })

    await harness.manager.load()
    const serviceSet = (harness.manager as unknown as { serviceSet: { messages: { updateMessage: (message: ChatMessage) => Promise<ServiceResult<ChatMessage>> } } }).serviceSet
    const originalUpdate = serviceSet.messages.updateMessage
    serviceSet.messages.updateMessage = async (message) => {
      if (message.status === 'streaming') {
        writeStarted()
        await writeGate
      }
      return originalUpdate(message)
    }

    const send = harness.manager.send('c1', 'cancel during persistence')
    await started
    const cancelling = harness.manager.cancel('c1')
    expect(harness.manager.getSnapshot().conversations.find((conversation) => conversation.id === 'c1')?.messages.find((message) => message.role === 'assistant')?.status).toBe('cancelled')
    releaseWrite()
    expect(await cancelling).toBe(true)
    await send

    expect(harness.getMessages('c1').find((message) => message.role === 'assistant')?.status).toBe('cancelled')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('cancelled')
  })

  it('finalizes a normally exhausted stream as an actionable error', async () => {
    const harness = makeHarness(async function* (requestId) {
      yield { type: 'started', messageId: requestId }
      yield { type: 'chunk', messageId: requestId, content: 'partial answer' }
    })
    await harness.manager.load()

    expect(await harness.manager.send('c1', 'end without terminal')).toBe(true)
    const assistant = harness.getMessages('c1').find((message) => message.role === 'assistant')
    expect(assistant?.status).toBe('error')
    expect(assistant?.content).toBe('partial answer')
    expect(assistant?.error).toContain('ended before it completed')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('failed')
    expect((harness.manager as unknown as { activeStreams: Map<string, unknown> }).activeStreams.has('c1')).toBe(false)
    expect((harness.manager as unknown as { sendLocks: Map<string, unknown> }).sendLocks.has('c1')).toBe(false)
  })

  it('stops the AI request and releases tracking when cancellation persistence throws', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    const harness = makeHarness(async function* (requestId) {
      yield { type: 'started', messageId: requestId }
      await gate
      yield { type: 'chunk', messageId: requestId, content: 'late' }
    })
    harness.setCancelHandler(() => release())
    await harness.manager.load()
    const serviceSet = (harness.manager as unknown as { serviceSet: { messages: { updateMessage: (message: ChatMessage) => Promise<ServiceResult<ChatMessage>> } } }).serviceSet
    const originalUpdate = serviceSet.messages.updateMessage
    serviceSet.messages.updateMessage = async (message) => {
      if (message.status === 'cancelled') throw new Error('storage rejected update')
      return originalUpdate(message)
    }

    const send = harness.manager.send('c1', 'cancel despite storage failure')
    await new Promise((resolve) => setTimeout(resolve, 0))
    const requestId = (harness.manager as unknown as { activeStreams: Map<string, { requestId: string }> }).activeStreams.get('c1')?.requestId
    expect(await harness.manager.cancel('c1')).toBe(false)
    await send

    expect(harness.cancelled).toContain(requestId)
    expect((harness.manager as unknown as { activeStreams: Map<string, unknown> }).activeStreams.has('c1')).toBe(false)
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('cancelled')
    expect(harness.manager.getSnapshot().errorByConversation.c1).toContain('could not be persisted')
  })

  it('does not let a cancelled request rejection overwrite a newer active request', async () => {
    let releaseFirstReject!: () => void
    let firstStarted!: () => void
    let secondStarted!: () => void
    let secondChunkWriteStarted!: () => void
    let releaseSecondChunkWrite!: () => void
    let secondChunkPersisted!: () => void
    let completeSecond!: () => void
    const firstStartedPromise = new Promise<void>((resolve) => { firstStarted = resolve })
    const secondStartedPromise = new Promise<void>((resolve) => { secondStarted = resolve })
    const secondChunkWriteStartedPromise = new Promise<void>((resolve) => { secondChunkWriteStarted = resolve })
    const secondChunkWriteGate = new Promise<void>((resolve) => { releaseSecondChunkWrite = resolve })
    const secondChunkPersistedPromise = new Promise<void>((resolve) => { secondChunkPersisted = resolve })
    const secondComplete = new Promise<void>((resolve) => { completeSecond = resolve })
    const harness = makeHarness((requestId) => {
      if (harness.streamRequests.length === 1) {
        const rejectionGate = new Promise<void>((resolve) => { releaseFirstReject = resolve })
        return (async function* (): AsyncGenerator<AIStreamEvent> {
          firstStarted()
          yield { type: 'started', messageId: 'request-a' }
          await rejectionGate
          throw new Error('request A rejected after cancellation')
        })()
      }
      return (async function* () {
        secondStarted()
        yield { type: 'chunk' as const, messageId: requestId, content: 'new request still streaming' }
        await secondComplete
        yield { type: 'complete' as const, messageId: requestId }
      })()
    })

    await harness.manager.load()
    const serviceSet = (harness.manager as unknown as { serviceSet: { messages: { updateMessage: (message: ChatMessage) => Promise<ServiceResult<ChatMessage>> } } }).serviceSet
    const originalUpdate = serviceSet.messages.updateMessage
    serviceSet.messages.updateMessage = async (message) => {
      if (message.content === 'new request still streaming') {
        secondChunkWriteStarted()
        await secondChunkWriteGate
      }
      const result = await originalUpdate(message)
      if (message.content === 'new request still streaming') secondChunkPersisted()
      return result
    }
    const sendA = harness.manager.send('c1', 'request A')
    await firstStartedPromise
    const assistantA = harness.getMessages('c1').find((message) => message.role === 'assistant')!
    expect(await harness.manager.cancel('c1')).toBe(true)
    expect(harness.getMessages('c1').find((message) => message.id === assistantA.id)?.status).toBe('cancelled')

    const sendB = harness.manager.send('c1', 'request B')
    await secondStartedPromise
    await secondChunkWriteStartedPromise
    const assistantB = harness.getMessages('c1').find((message) => message.role === 'assistant' && message.id !== assistantA.id)!
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('streaming')

    releaseFirstReject()
    await sendA
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('streaming')
    expect(harness.manager.getSnapshot().errorByConversation.c1).toBeNull()
    expect(harness.getMessages('c1').find((message) => message.id === assistantA.id)?.status).toBe('cancelled')
    expect(harness.getMessages('c1').find((message) => message.id === assistantB.id)?.status).toBe('pending')
    expect((harness.manager as unknown as { activeStreams: Map<string, { requestId: string }> }).activeStreams.get('c1')?.requestId).toBe(harness.streamRequests[1].requestId)
    expect((harness.manager as unknown as { sendLocks: Map<string, unknown> }).sendLocks.has('c1')).toBe(true)

    releaseSecondChunkWrite()
    await secondChunkPersistedPromise
    completeSecond()
    expect(await sendB).toBe(true)
    expect(harness.getMessages('c1').find((message) => message.id === assistantB.id)?.status).toBe('complete')
    expect((harness.manager as unknown as { activeStreams: Map<string, unknown> }).activeStreams.has('c1')).toBe(false)
    expect((harness.manager as unknown as { sendLocks: Map<string, unknown> }).sendLocks.has('c1')).toBe(false)
  })

  it('ignores late chunk and terminal events from request A after request B starts', async () => {
    let releaseFirst!: () => void
    let firstStarted!: () => void
    let secondStarted!: () => void
    let completeSecond!: () => void
    const firstStartedPromise = new Promise<void>((resolve) => { firstStarted = resolve })
    const secondStartedPromise = new Promise<void>((resolve) => { secondStarted = resolve })
    const secondComplete = new Promise<void>((resolve) => { completeSecond = resolve })
    const harness = makeHarness((requestId) => {
      if (harness.streamRequests.length === 1) {
        return (async function* () {
          firstStarted()
          await new Promise<void>((resolve) => { releaseFirst = resolve })
          yield { type: 'chunk' as const, messageId: requestId, content: 'stale old chunk' }
          yield { type: 'complete' as const, messageId: requestId }
        })()
      }
      return (async function* () {
        secondStarted()
        yield { type: 'chunk' as const, messageId: requestId, content: 'current answer' }
        await secondComplete
        yield { type: 'complete' as const, messageId: requestId }
      })()
    })

    await harness.manager.load()
    const sendA = harness.manager.send('c1', 'request A')
    await firstStartedPromise
    const assistantA = harness.getMessages('c1').find((message) => message.role === 'assistant')!
    expect(await harness.manager.cancel('c1')).toBe(true)

    const sendB = harness.manager.send('c1', 'request B')
    await secondStartedPromise
    const assistantB = harness.getMessages('c1').find((message) => message.role === 'assistant' && message.id !== assistantA.id)!
    releaseFirst()
    await sendA

    expect(harness.getMessages('c1').find((message) => message.id === assistantA.id)?.status).toBe('cancelled')
    expect(harness.getMessages('c1').find((message) => message.id === assistantA.id)?.content).not.toContain('stale old chunk')
    expect(harness.getMessages('c1').find((message) => message.id === assistantB.id)?.content).toBe('current answer')
    expect(harness.getMessages('c1').find((message) => message.id === assistantB.id)?.status).toBe('streaming')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('streaming')

    completeSecond()
    expect(await sendB).toBe(true)
    expect(harness.getMessages('c1').find((message) => message.id === assistantB.id)?.content).toBe('current answer')
  })

  it('retries the failed assistant message without duplicating the user message', async () => {
    let attempts = 0
    const harness = makeHarness(async function* (requestId) {
      attempts += 1
      yield { type: 'started', messageId: requestId }
      if (attempts === 2) {
        yield { type: 'error', messageId: requestId, error: 'temporary failure' }
      } else {
        yield { type: 'chunk', messageId: requestId, content: attempts === 1 ? 'earlier response' : 'recovered' }
        yield { type: 'complete', messageId: requestId }
      }
    })

    await harness.manager.load()
    await harness.manager.send('c1', 'prior question')
    await harness.manager.send('c1', 'retry me')
    const originalAssistant = harness.getMessages('c1').find((message) => message.role === 'assistant')
    const userCountBefore = harness.getMessages('c1').filter((message) => message.role === 'user').length
    const assistantCountBefore = harness.getMessages('c1').filter((message) => message.role === 'assistant').length

    expect(originalAssistant?.status).toBe('error')
    expect(await harness.manager.retry('c1')).toBe(true)

    const finalMessages = harness.getMessages('c1')
    expect(finalMessages.filter((message) => message.role === 'user')).toHaveLength(userCountBefore)
    expect(finalMessages.filter((message) => message.role === 'assistant')).toHaveLength(assistantCountBefore)
    expect(finalMessages.find((message) => message.id === originalAssistant?.id)?.content).toBe('recovered')
    expect(attempts).toBe(3)
    expect(harness.streamRequests[2].history.map(({ role, content }) => [role, content])).toEqual([
      ['user', 'prior question'],
      ['assistant', 'earlier response'],
    ])
  })

  it('regenerates a completed response in place using preceding history only', async () => {
    let attempts = 0
    const harness = makeHarness(async function* (requestId) {
      attempts += 1
      yield { type: 'started', messageId: requestId }
      yield { type: 'chunk', messageId: requestId, content: attempts < 3 ? `answer ${attempts}` : 'regenerated answer' }
      yield { type: 'complete', messageId: requestId }
    })
    await harness.manager.load()
    await harness.manager.send('c1', 'first prompt')
    await harness.manager.send('c1', 'second prompt')
    const assistantMessagesBefore = harness.getMessages('c1').filter((message) => message.role === 'assistant')
    const targetId = assistantMessagesBefore[0].id
    expect(assistantMessagesBefore.find((message) => message.id === targetId)?.content).toBe('answer 2')

    expect(await harness.manager.retry('c1')).toBe(true)

    const finalAssistantMessages = harness.getMessages('c1').filter((message) => message.role === 'assistant')
    expect(finalAssistantMessages).toHaveLength(assistantMessagesBefore.length)
    expect(finalAssistantMessages.find((message) => message.id === targetId)?.content).toBe('regenerated answer')
    expect(harness.getMessages('c1').filter((message) => message.role === 'user')).toHaveLength(2)
    expect(harness.streamRequests[2].message).toBe('second prompt')
    expect(harness.streamRequests[2].history.map(({ role, content }) => [role, content])).toEqual([
      ['user', 'first prompt'],
      ['assistant', 'answer 1'],
    ])
  })

  it('restores failed interaction state when retry persistence rejects', async () => {
    const harness = makeHarness(async function* (requestId) {
      yield { type: 'started', messageId: requestId }
      yield { type: 'error', messageId: requestId, error: 'first attempt failed' }
    })
    await harness.manager.load()
    await harness.manager.send('c1', 'retry after rejected update')
    const originalUserIds = harness.getMessages('c1').filter((message) => message.role === 'user').map((message) => message.id)
    const originalAssistantIds = harness.getMessages('c1').filter((message) => message.role === 'assistant').map((message) => message.id)
    const serviceSet = (harness.manager as unknown as { serviceSet: { messages: { updateMessage: (message: ChatMessage) => Promise<ServiceResult<ChatMessage>> } } }).serviceSet
    serviceSet.messages.updateMessage = async () => { throw new Error('storage promise rejected') }

    expect(await harness.manager.retry('c1')).toBe(false)
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('failed')
    expect(harness.manager.getSnapshot().errorByConversation.c1).toContain('storage promise rejected')
    expect(harness.getMessages('c1').filter((message) => message.role === 'user').map((message) => message.id)).toEqual(originalUserIds)
    expect(harness.getMessages('c1').filter((message) => message.role === 'assistant').map((message) => message.id)).toEqual(originalAssistantIds)
    expect(harness.streamRequests).toHaveLength(1)
    expect((harness.manager as unknown as { activeStreams: Map<string, unknown> }).activeStreams.has('c1')).toBe(false)
    expect((harness.manager as unknown as { sendLocks: Map<string, unknown> }).sendLocks.has('c1')).toBe(false)
  })

  it.each(['chunk-result', 'complete-result', 'chunk-rejection'] as const)(
    'makes %s persistence failure retryable without creating duplicate messages',
    async (failureMode) => {
      let attempts = 0
      let failureInjected = false
      const harness = makeHarness(async function* (requestId) {
        attempts += 1
        yield { type: 'started', messageId: requestId }
        yield { type: 'chunk', messageId: requestId, content: attempts === 1 ? 'first try' : 'retry answer' }
        yield { type: 'complete', messageId: requestId }
      })
      await harness.manager.load()
      const serviceSet = (harness.manager as unknown as { serviceSet: { messages: { updateMessage: (message: ChatMessage) => Promise<ServiceResult<ChatMessage>> } } }).serviceSet
      const originalUpdate = serviceSet.messages.updateMessage
      serviceSet.messages.updateMessage = async (message) => {
        const shouldFailChunk = failureMode.startsWith('chunk') && message.status === 'streaming'
        const shouldFailComplete = failureMode === 'complete-result' && message.status === 'complete'
        if (!failureInjected && (shouldFailChunk || shouldFailComplete)) {
          failureInjected = true
          if (failureMode === 'chunk-rejection') throw new Error('chunk persistence rejected')
          return failure('STORAGE_UNAVAILABLE', 'assistant response write failed')
        }
        return originalUpdate(message)
      }

      expect(await harness.manager.send('c1', 'preserve this user turn')).toBe(true)
      const usersBeforeRetry = harness.getMessages('c1').filter((message) => message.role === 'user').map((message) => message.id)
      const assistantsBeforeRetry = harness.getMessages('c1').filter((message) => message.role === 'assistant')
      expect(assistantsBeforeRetry).toHaveLength(1)
      expect(assistantsBeforeRetry[0].status).toBe('error')
      expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('failed')

      expect(await harness.manager.retry('c1')).toBe(true)
      const finalUsers = harness.getMessages('c1').filter((message) => message.role === 'user')
      const finalAssistants = harness.getMessages('c1').filter((message) => message.role === 'assistant')
      expect(finalUsers.map((message) => message.id)).toEqual(usersBeforeRetry)
      expect(finalAssistants.map((message) => message.id)).toEqual([assistantsBeforeRetry[0].id])
      expect(finalAssistants[0].status).toBe('complete')
      expect(finalAssistants[0].content).toBe('retry answer')
      expect(harness.streamRequests).toHaveLength(2)
      expect(harness.streamRequests[1].message).toBe('preserve this user turn')
      expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('completed')
    },
  )

  it('keeps retry state when the retried AI request also fails', async () => {
    const harness = makeHarness(async function* (requestId) {
      yield { type: 'started', messageId: requestId }
      yield { type: 'error', messageId: requestId, error: 'still unavailable' }
    })
    await harness.manager.load()
    await harness.manager.send('c1', 'keep one user message')
    const assistantId = harness.getMessages('c1').find((message) => message.role === 'assistant')?.id

    expect(await harness.manager.retry('c1')).toBe(false)
    const messages = harness.getMessages('c1')
    expect(messages.filter((message) => message.role === 'user')).toHaveLength(1)
    expect(messages.filter((message) => message.role === 'assistant')).toHaveLength(1)
    expect(messages.find((message) => message.id === assistantId)?.status).toBe('error')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('failed')
  })

  it('synchronously rejects rapid concurrent sends in one conversation', async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => { release = resolve })
    let streamCount = 0
    const harness = makeHarness(async function* (requestId) {
      streamCount += 1
      yield { type: 'started', messageId: requestId }
      await gate
      yield { type: 'complete', messageId: requestId }
    })

    await harness.manager.load()
    const first = harness.manager.send('c1', 'one click')
    const second = harness.manager.send('c1', 'double click')
    expect(await second).toBe(false)
    release()
    expect(await first).toBe(true)
    expect(streamCount).toBe(1)
    expect(harness.getMessages('c1').filter((message) => message.role === 'user')).toHaveLength(1)
  })

  it('keeps requests and messages isolated when switching conversations', async () => {
    const harness = makeHarness((requestId) => immediateSuccess(requestId))
    await harness.manager.load()
    await harness.manager.send('c1', 'for first')
    harness.manager.open('c2')
    await harness.manager.send('c2', 'for second')

    expect(harness.getMessages('c1').every((message) => message.conversationId === 'c1')).toBe(true)
    expect(harness.getMessages('c2').every((message) => message.conversationId === 'c2')).toBe(true)
    expect(harness.getMessages('c1').map((message) => message.content)).toContain('for first')
    expect(harness.getMessages('c2').map((message) => message.content)).toContain('for second')
  })

  it('allows independent streams in different conversations at the same time', async () => {
    const releases = new Map<string, () => void>()
    const harness = makeHarness(async function* (requestId) {
      yield { type: 'started', messageId: requestId }
      await new Promise<void>((resolve) => releases.set(requestId, resolve))
      yield { type: 'complete', messageId: requestId }
    })

    await harness.manager.load()
    const first = harness.manager.send('c1', 'first concurrent')
    const second = harness.manager.send('c2', 'second concurrent')
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(releases.size).toBe(2)
    for (const release of releases.values()) release()
    expect(await Promise.all([first, second])).toEqual([true, true])
    expect(harness.getMessages('c1').filter((message) => message.role === 'user')).toHaveLength(1)
    expect(harness.getMessages('c2').filter((message) => message.role === 'user')).toHaveLength(1)
  })

  it('leaves persisted user history intact when assistant placeholder persistence fails', async () => {
    const harness = makeHarness((requestId) => immediateSuccess(requestId))
    await harness.manager.load()
    const serviceSet = (harness.manager as unknown as { serviceSet: { messages: { saveMessage: (message: ChatMessage) => Promise<ServiceResult<ChatMessage>> } } }).serviceSet
    const originalSave = serviceSet.messages.saveMessage
    let writes = 0
    serviceSet.messages.saveMessage = async (message) => {
      writes += 1
      if (writes === 2) return failure('STORAGE_UNAVAILABLE', 'write failure')
      return originalSave(message)
    }

    expect(await harness.manager.send('c1', 'preserve me')).toBe(false)
    expect(harness.getMessages('c1').filter((message) => message.role === 'user')).toHaveLength(1)
    expect(harness.getMessages('c1').filter((message) => message.role === 'assistant')).toHaveLength(0)
  })

  it('does not report success or start AI when conversation metadata persistence fails', async () => {
    let streamCount = 0
    const harness = makeHarness(async function* (requestId) {
      streamCount += 1
      yield { type: 'complete', messageId: requestId }
    })
    await harness.manager.load()
    const serviceSet = (harness.manager as unknown as { serviceSet: { conversations: { updateConversation: (conversation: Conversation) => Promise<ServiceResult<Conversation>> } } }).serviceSet
    serviceSet.conversations.updateConversation = async () => failure('STORAGE_UNAVAILABLE', 'conversation write failed')

    expect(await harness.manager.send('c1', 'persist metadata first')).toBe(false)
    expect(streamCount).toBe(0)
    expect(harness.getMessages('c1').find((message) => message.role === 'assistant')?.status).toBe('error')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('failed')
  })

  it('keeps the selected conversation and independent stream states when cancelling a background conversation', async () => {
    const releases = new Map<string, () => void>()
    const started = new Map<string, () => void>()
    const startedPromises = new Map<string, Promise<void>>()
    for (const id of ['c1', 'c2']) {
      startedPromises.set(id, new Promise<void>((resolve) => started.set(id, resolve)))
    }
    const harness = makeHarness(async function* (requestId) {
      const conversationId = harness.streamRequests.length === 1 ? 'c1' : 'c2'
      started.get(conversationId)?.()
      await new Promise<void>((resolve) => releases.set(conversationId, resolve))
      yield { type: 'complete', messageId: requestId }
    })
    harness.setCancelHandler((requestId) => {
      const index = harness.streamRequests.findIndex((request) => request.requestId === requestId)
      if (index === 0) releases.get('c1')?.()
    })

    await harness.manager.load()
    const first = harness.manager.send('c1', 'background conversation request')
    await startedPromises.get('c1')
    expect(harness.manager.getSnapshot().activeId).toBe('c1')

    harness.manager.open('c2')
    const second = harness.manager.send('c2', 'selected conversation request')
    await startedPromises.get('c2')
    expect(harness.manager.getSnapshot().activeId).toBe('c2')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('streaming')
    expect(harness.manager.getSnapshot().interactionByConversation.c2).toBe('streaming')

    expect(await harness.manager.cancel('c1')).toBe(true)
    await first
    expect(harness.manager.getSnapshot().activeId).toBe('c2')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('cancelled')
    expect(harness.manager.getSnapshot().interactionByConversation.c2).toBe('streaming')
    expect(harness.getMessages('c1').find((message) => message.role === 'assistant')?.status).toBe('cancelled')

    harness.manager.open('c1')
    expect(harness.manager.getSnapshot().interactionByConversation.c1).toBe('cancelled')
    harness.manager.open('c2')
    releases.get('c2')?.()
    expect(await second).toBe(true)
    expect(harness.manager.getSnapshot().activeId).toBe('c2')
    expect(harness.manager.getSnapshot().interactionByConversation.c2).toBe('completed')
    expect(harness.getMessages('c2').find((message) => message.role === 'assistant')?.status).toBe('complete')
  })
})
