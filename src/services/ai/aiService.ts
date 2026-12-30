import type { AIStreamEvent, AIStreamRequest, ChatMessage } from '../../types/conversation'

export interface AIService {
  stream(request: AIStreamRequest, signal?: AbortSignal): AsyncIterable<AIStreamEvent>
  cancel(requestId: string): Promise<void>
  streamMessage(message: string, history: ChatMessage[], onChunk: (chunk: string) => void): Promise<string>
}

export class MockAIService implements AIService {
  private activeRequestIds = new Map<string, AbortController>()

  private generateResponse(message: string): string {
    const normalized = message.toLowerCase()
    if (normalized.includes('simulate ai error') || normalized.includes('test ai error')) {
      throw new Error('ALAD could not complete the mock response. Please retry.')
    }
    if (normalized.includes('plan') || normalized.includes('project')) {
      return "Here’s a practical project plan:\n\n1. Define the outcome and success criteria.\n2. Break the work into short, owned milestones.\n3. Schedule a focused review and remove blockers early.\n4. Keep stakeholders updated with one concise status.\n\nI can turn this into tasks or a calendar schedule next."
    }
    if (normalized.includes('code') || normalized.includes('debug')) {
      return "A useful debugging process is:\n\n```ts\nconst verify = (input: unknown) => {\n  if (!input) throw new Error('Missing input')\n  return input\n}\n```\n\nFirst isolate the smallest failing case, verify the input and output, and inspect the state change immediately before the failure."
    }
    if (normalized.includes('hello') || normalized.includes('hi')) {
      return 'Hello. I’m ALAD, ready to help you plan the day, review work, or turn an idea into action.'
    }
    return "I've organized the key points and next steps for you. Here’s a clear plan: start by reviewing the most important item, block focused time on your calendar, and then share the outcome with the relevant team."
  }

  async streamMessage(message: string, history: ChatMessage[], onChunk: (chunk: string) => void) {
    void history
    const response = this.generateResponse(message)
    for (const word of response.split(/(\s+)/)) {
      await new Promise((resolve) => window.setTimeout(resolve, 18 + Math.random() * 28))
      onChunk(word)
    }
    return response
  }

  async *stream(request: AIStreamRequest, signal?: AbortSignal): AsyncIterable<AIStreamEvent> {
    const requestId = request.requestId ?? `mock-${crypto.randomUUID()}`
    const controller = new AbortController()
    const combinedSignal = signal
      ? signal
      : controller.signal

    this.activeRequestIds.set(requestId, controller)
    const messageId = crypto.randomUUID()

    try {
      yield { type: 'started', messageId }
      const response = this.generateResponse(request.message)

      for (const word of response.split(/(\s+)/)) {
        if (combinedSignal.aborted) {
          yield { type: 'cancelled', messageId }
          return
        }

        await new Promise((resolve) => window.setTimeout(resolve, 18 + Math.random() * 28))

        if (combinedSignal.aborted) {
          yield { type: 'cancelled', messageId }
          return
        }

        yield { type: 'chunk', messageId, content: word }
      }

      yield { type: 'complete', messageId }
    } catch (error) {
      yield {
        type: 'error',
        messageId,
        error: error instanceof Error ? error.message : 'The AI operation failed.',
      }
    } finally {
      this.activeRequestIds.delete(requestId)
      controller.abort()
    }
  }

  async cancel(requestId: string): Promise<void> {
    const controller = this.activeRequestIds.get(requestId)
    if (controller) {
      controller.abort()
      this.activeRequestIds.delete(requestId)
    }
  }
}

export const aiService: AIService = new MockAIService()
