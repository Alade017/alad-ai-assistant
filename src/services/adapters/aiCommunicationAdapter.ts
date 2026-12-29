import type { AICommunicationService } from '../interfaces'
import type { AIStreamRequest } from '../../types/conversation'
import { aiService } from '../ai/aiService'
import { success } from '../result'

const activeControllers = new Map<string, AbortController>()

export const aiCommunicationAdapter: AICommunicationService = {
  stream(request: AIStreamRequest, signal?: AbortSignal) {
    const requestId = request.requestId ?? `request-${crypto.randomUUID()}`
    const controller = new AbortController()

    activeControllers.set(requestId, controller)

    const combinedRequest: AIStreamRequest = { ...request, requestId }

    const combinedSignal = signal
      ? AbortSignal.any([signal, controller.signal])
      : controller.signal

    return aiService.stream(combinedRequest, combinedSignal)
  },

  async cancel(requestId) {
    const controller = activeControllers.get(requestId)
    if (controller) {
      controller.abort()
      await aiService.cancel(requestId)
      activeControllers.delete(requestId)
    }
    return success(null)
  },
}
