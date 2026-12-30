import { describe, expect, it, vi } from 'vitest'
import type { AIStreamEvent, AIStreamRequest } from '../../types/conversation'
import type { AIService } from '../ai/aiService'
import { createAICommunicationAdapter } from './aiCommunicationAdapter'

const request: AIStreamRequest = {
  requestId: 'request-test',
  conversationId: 'conversation-test',
  message: 'hello',
  history: [],
  attachments: [],
}

describe('AI communication adapter resource cleanup', () => {
  it('aborts and releases the controller after successful completion', async () => {
    let observedSignal: AbortSignal | undefined
    const cancel = vi.fn(async () => {})
    const provider: AIService = {
      async *stream(_request, signal) {
        observedSignal = signal
        yield { type: 'started', messageId: 'message-test' }
        yield { type: 'complete', messageId: 'message-test' }
      },
      cancel,
      async streamMessage() { return '' },
    }
    const adapter = createAICommunicationAdapter(provider)
    const events: AIStreamEvent[] = []
    for await (const event of adapter.stream(request)) events.push(event)

    expect(events.map((event) => event.type)).toEqual(['started', 'complete'])
    expect(observedSignal?.aborted).toBe(true)
    await adapter.cancel('request-test')
    expect(observedSignal?.aborted).toBe(true)
    expect(cancel).not.toHaveBeenCalled()
  })

  it('releases the controller after provider errors', async () => {
    let observedSignal: AbortSignal | undefined
    const cancel = vi.fn(async () => {})
    const provider: AIService = {
      async *stream(_request, signal) {
        observedSignal = signal
        yield { type: 'started', messageId: 'message-test' }
        throw new Error('provider failure')
      },
      cancel,
      async streamMessage() { return '' },
    }
    const adapter = createAICommunicationAdapter(provider)
    const iterator = adapter.stream(request)[Symbol.asyncIterator]()
    await iterator.next()
    await expect(iterator.next()).rejects.toThrow('provider failure')
    expect(observedSignal?.aborted).toBe(true)
    expect((await adapter.cancel('request-test')).ok).toBe(true)
    expect(cancel).not.toHaveBeenCalled()
  })

  it('cancels the matching request and releases its controller', async () => {
    let observedSignal: AbortSignal | undefined
    const cancel = vi.fn(async () => {})
    const provider: AIService = {
      async *stream(_request, signal) {
        observedSignal = signal
        yield { type: 'started', messageId: 'message-test' }
        if (!signal?.aborted) {
          await new Promise((resolve) => signal?.addEventListener('abort', resolve, { once: true }))
        }
        yield { type: 'cancelled', messageId: 'message-test' }
      },
      cancel,
      async streamMessage() { return '' },
    }
    const adapter = createAICommunicationAdapter(provider)
    const iterator = adapter.stream(request)[Symbol.asyncIterator]()
    await iterator.next()
    const result = await adapter.cancel('request-test')
    const event = await iterator.next()

    expect(result.ok).toBe(true)
    expect(cancel).toHaveBeenCalledWith('request-test')
    expect(observedSignal?.aborted).toBe(true)
    expect(event.value?.type).toBe('cancelled')
  })

  it('releases the controller even when provider cancellation throws', async () => {
    const cancel = vi.fn(async () => { throw new Error('provider cancel failed') })
    const provider: AIService = {
      async *stream(_request, signal) {
        yield { type: 'started', messageId: 'message-test' }
        await new Promise((resolve) => signal?.addEventListener('abort', resolve, { once: true }))
      },
      cancel,
      async streamMessage() { return '' },
    }
    const adapter = createAICommunicationAdapter(provider)
    const iterator = adapter.stream(request)[Symbol.asyncIterator]()
    await iterator.next()

    const failedCancel = await adapter.cancel('request-test')
    const secondCancel = await adapter.cancel('request-test')
    expect(failedCancel.ok).toBe(false)
    expect(secondCancel.ok).toBe(true)
    expect(cancel).toHaveBeenCalledTimes(1)
  })
})
