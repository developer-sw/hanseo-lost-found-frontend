import type { ApiEnvelope } from '../types/api'
import { getApiOrigin } from './config'

type ApiQueryValue = string | number | boolean | null | undefined

export type ApiRequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  query?: Readonly<Record<string, ApiQueryValue>>
  signal?: AbortSignal
} & ({ json?: unknown; form?: never } | { form: FormData; json?: never })

export type ApiErrorKind = 'bad-request' | 'invalid-credentials' | 'sign-in-required' | 'session-expired'
  | 'forbidden' | 'not-found' | 'conflict' | 'server-error' | 'http-error' | 'invalid-response'
  | 'network-error' | 'html-response' | 'aborted'

export class ApiError extends Error {
  readonly kind: ApiErrorKind
  readonly status?: number
  readonly code?: string

  constructor(kind: ApiErrorKind, message: string, details: { status?: number; code?: string; cause?: unknown } = {}) {
    super(message, { cause: details.cause })
    this.name = 'ApiError'
    this.kind = kind
    this.status = details.status
    this.code = details.code
  }
}

function classifyHttpError(status: number, code?: string): ApiErrorKind {
  switch (status) {
    case 400: return 'bad-request'
    case 401:
      if (code === 'SESSION_EXPIRED') return 'session-expired'
      if (code === 'LOGIN_FAILED') return 'invalid-credentials'
      return 'sign-in-required'
    case 403: return 'forbidden'
    case 404: return 'not-found'
    case 409: return 'conflict'
    default: return status >= 500 ? 'server-error' : 'http-error'
  }
}

function transportError(error: unknown, signal?: AbortSignal, status?: number) {
  const aborted = signal?.aborted || (error instanceof Error && error.name === 'AbortError')
  return new ApiError(aborted ? 'aborted' : 'network-error', aborted ? 'API 요청이 취소되었습니다.' : '서버에 연결하지 못했습니다.', { status, cause: error })
}

function makeRequestUrl(path: `/api/${string}`, query?: ApiRequestOptions['query']) {
  const url = new URL(path, 'http://localhost')
  if (!path.startsWith('/api/') || !url.pathname.startsWith('/api/') || url.search || url.hash || path.includes('\\')) {
    throw new TypeError('API 경로와 쿼리를 각각 지정해 주세요.')
  }
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null && value !== '') url.searchParams.set(key, String(value))
  }
  return `${getApiOrigin()}${url.pathname}${url.search}`
}

function readEnvelope(value: unknown): ApiEnvelope<unknown> | undefined {
  if (!value || typeof value !== 'object' || !('success' in value)) return undefined
  if (value.success === true && 'data' in value) return { success: true, data: value.data }
  if (value.success === false && 'code' in value && 'message' in value
    && typeof value.code === 'string' && typeof value.message === 'string') {
    return { success: false, code: value.code, message: value.message }
  }
  return undefined
}

let sessionScope = new AbortController()
export const sessionEvents = new EventTarget()

export function invalidateSessionRequests() {
  sessionScope.abort()
  sessionScope = new AbortController()
}

export async function apiRequest<T>(path: `/api/${string}`, options: ApiRequestOptions = {}): Promise<T> {
  const { method = 'GET', query, json, form } = options
  const publicCatalog = path === '/api/categories' || path === '/api/buildings'
  const protectedRequest = !publicCatalog && !path.startsWith('/api/auth/')
  const signal = protectedRequest
    ? (options.signal ? AbortSignal.any([options.signal, sessionScope.signal]) : sessionScope.signal)
    : options.signal
  const url = makeRequestUrl(path, query)
  const headers: Record<string, string> = { Accept: 'application/json' }
  let body: BodyInit | undefined = form
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json'
    body = JSON.stringify(json)
  }

  let response: Response
  try {
    response = await fetch(url, {
      method, credentials: 'include', headers, body, signal, redirect: 'error',
      cache: publicCatalog ? 'default' : 'no-store',
    })
  } catch (error) {
    throw transportError(error, signal)
  }

  let raw: string
  try {
    raw = await response.text()
  } catch (error) {
    throw transportError(error, signal, response.status)
  }

  if (response.headers.get('content-type')?.toLowerCase().includes('text/html') || /^\s*<(?:!doctype\s+html|html)\b/i.test(raw)) {
    throw new ApiError('html-response', 'API 대신 HTML 페이지를 받았습니다. 개발 프록시와 백엔드 접속 상태를 확인해 주세요.', { status: response.status })
  }

  let envelope: ApiEnvelope<unknown> | undefined
  try {
    envelope = readEnvelope(JSON.parse(raw))
  } catch {
    // Proxy failures can have a plain-text body instead of the API envelope.
  }

  if (signal?.aborted) throw transportError(signal.reason, signal, response.status)
  if (envelope && !envelope.success) {
    if (protectedRequest && response.status === 401 && ['LOGIN_REQUIRED', 'SESSION_EXPIRED'].includes(envelope.code)) {
      sessionEvents.dispatchEvent(new Event(envelope.code))
    }
    throw new ApiError(classifyHttpError(response.status, envelope.code), envelope.message, { status: response.status, code: envelope.code })
  }
  if (!response.ok) {
    throw new ApiError(classifyHttpError(response.status), `API 요청이 실패했습니다. (${response.status})`, { status: response.status })
  }
  if (!envelope) {
    throw new ApiError('invalid-response', 'API 응답 형식을 확인해 주세요.', { status: response.status })
  }

  return envelope.data as T
}
