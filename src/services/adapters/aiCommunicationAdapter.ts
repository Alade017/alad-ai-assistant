import type { AICommunicationService } from '../interfaces'
import type { AIStreamRequest } from '../../types/conversation'
import type { AIService } from '../ai/aiService'
import { aiService } from '../ai/aiService'
import { failure, success } from '../result'

export function createAICommunicationAdapter(provider: AIService): AICommunicationService {
  const activeControllers = new Map<string, AbortController>()

  return {
    async *stream(request: AIStreamRequest, signal?: AbortSignal) {
      const requestId = request.requestId ?? `request-${crypto.randomUUID()}`
      const controller = new AbortController()
      activeControllers.set(requestId, controller)
      const combinedRequest: AIStreamRequest = { ...request, requestId }
      const combinedSignal = signal
        ? AbortSignal.any([signal, controller.signal])
        : controller.signal

      try {
        yield* provider.stream(combinedRequest, combinedSignal)
      } finally {
        if (activeControllers.get(requestId) === controller) activeControllers.delete(requestId)
        if (!controller.signal.aborted) controller.abort()
      }
    },

    async cancel(requestId) {
      const controller = activeControllers.get(requestId)
      if (controller) {
        controller.abort()
        try {
          await provider.cancel(requestId)
        } catch (error) {
          return failure<null>('UNKNOWN', error instanceof Error ? error.message : 'The AI request could not be cancelled.', true)
        } finally {
          if (activeControllers.get(requestId) === controller) activeControllers.delete(requestId)
        }
      }
      return success(null)
    },
  }
}

export const aiCommunicationAdapter: AICommunicationService = createAICommunicationAdapter(aiService)
