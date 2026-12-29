import { environment } from '../config/environment'
import type { ServiceResult } from './result'
import { failure } from './result'

export interface ApiRequest {
  path: string
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

export interface ApiClient {
  request<T>(request: ApiRequest): Promise<ServiceResult<T>>
}

export class FrontendApiClient implements ApiClient {
  async request<T>({ path, method = 'GET', body, signal }: ApiRequest): Promise<ServiceResult<T>> {
    if (!environment.apiBaseUrl) {
      return failure('UNKNOWN', 'No API base URL is configured.', false)
    }

    try {
      const response = await fetch(`${environment.apiBaseUrl}${path}`, {
        method,
        headers: body ? { 'Content-Type': 'application/json' } : undefined,
        body: body ? JSON.stringify(body) : undefined,
        signal,
      })

      if (!response.ok) {
        return failure('UNKNOWN', `Request failed with status ${response.status}.`, response.status >= 500)
      }

      return { ok: true, data: await response.json() as T }
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        return failure('CANCELLED', 'The request was cancelled.', false)
      }
      return failure('UNKNOWN', error instanceof Error ? error.message : 'The request failed.', true)
    }
  }
}

export const apiClient: ApiClient = new FrontendApiClient()
