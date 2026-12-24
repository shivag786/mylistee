/**
 * Shared API contract types. Mirrors the Laravel standard response envelope
 * (document/phase/03 §Error Handling, phase/04 §Response Format).
 */

export interface ApiResponse<T> {
  success: boolean
  message: string
  data: T
  meta?: PaginationMeta | null
  errors?: Record<string, string[]> | null
}

export interface ApiErrorResponse {
  success: false
  message: string
  errors?: Record<string, string[]>
  status: number
}

export interface PaginationMeta {
  currentPage: number
  lastPage: number
  perPage: number
  total: number
}

export interface Paginated<T> {
  items: T[]
  meta: PaginationMeta
}

/** Normalized error thrown by the API client and surfaced to the UI. */
export class ApiError extends Error {
  readonly status: number
  readonly errors?: Record<string, string[]>

  constructor(message: string, status: number, errors?: Record<string, string[]>) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
  }

  /** What went wrong in words: the first field's own message, not "The given data was invalid". */
  get reason(): string {
    return Object.values(this.errors ?? {})[0]?.[0] ?? this.message
  }

  get isNetworkError(): boolean {
    return this.status === 0
  }

  get isUnauthorized(): boolean {
    return this.status === 401
  }

  /**
   * Worth trying again: no answer at all (offline, timeout), too many requests,
   * or the server saying it is briefly unavailable (503 is what the API sends
   * while its database restarts). Nothing about the request itself was wrong.
   */
  get isTransient(): boolean {
    return [0, 429, 502, 503, 504].includes(this.status)
  }
}
