export type ServiceErrorCode =
  | 'NOT_FOUND'
  | 'VALIDATION'
  | 'STORAGE_UNAVAILABLE'
  | 'CORRUPT_STORAGE'
  | 'CANCELLED'
  | 'UNAUTHENTICATED'
  | 'UNKNOWN'

export interface ServiceError {
  code: ServiceErrorCode
  message: string
  retryable: boolean
}

export type ServiceResult<T> =
  | { ok: true; data: T }
  | { ok: false; error: ServiceError }

export function success<T>(data: T): ServiceResult<T> {
  return { ok: true, data }
}

export function failure<T = never>(code: ServiceErrorCode, message: string, retryable = false): ServiceResult<T> {
  return { ok: false, error: { code, message, retryable } }
}

export function unknownFailure(error: unknown): ServiceError {
  if (error instanceof Error) {
    return { code: 'UNKNOWN', message: error.message, retryable: true }
  }
  return { code: 'UNKNOWN', message: 'An unexpected error occurred.', retryable: true }
}
