import type { AuthState, LoginRequest } from '../types/auth'
import { toAuthUserView } from '../utils/studentApiAdapters'
import { ApiError, invalidateSessionRequests, sessionEvents } from './apiClient'
import { authApi, authService } from './auth'
import { liveAuth } from './config'

let state: AuthState = liveAuth ? { status: 'checking' } : { status: 'anonymous' }
const listeners = new Set<() => void>()
let check: AbortController | undefined
let changing = false
const idleTimeoutMs = 30 * 60_000
let verifiedAt = 0
let started = false
let channel: BroadcastChannel | undefined

function publish(next: AuthState) {
  state = next
  if (next.status === 'authenticated') verifiedAt = Date.now()
  listeners.forEach(listener => listener())
}

function clearSession(expired: boolean) {
  check?.abort()
  invalidateSessionRequests()
  publish({ status: expired ? 'expired' : 'anonymous' })
}

export function authErrorMessage(error: unknown) {
  if (error instanceof ApiError) {
    if (error.kind === 'forbidden') return '이 계정에는 접근 권한이 없습니다.'
    if (error.kind === 'bad-request') return error.message
    if (['network-error', 'html-response', 'server-error'].includes(error.kind)) return '인증 서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.'
  }
  return '인증 요청을 처리하지 못했습니다. 다시 시도해 주세요.'
}

export async function restoreSession() {
  if (!liveAuth || changing || check && !check.signal.aborted) return
  const request = new AbortController()
  check = request
  invalidateSessionRequests()
  publish({ status: 'checking' })
  try {
    const user = toAuthUserView(await authApi.getMe(request.signal))
    if (!request.signal.aborted) publish({ status: 'authenticated', user })
  } catch (error) {
    if (request.signal.aborted) return
    if (error instanceof ApiError && error.status === 401 && (error.code === 'LOGIN_REQUIRED' || error.code === 'SESSION_EXPIRED')) {
      clearSession(error.kind === 'session-expired')
    } else publish({ status: 'error', message: authErrorMessage(error) })
  } finally {
    if (check === request) check = undefined
  }
}

export async function login(request: LoginRequest) {
  if (changing) throw new Error('인증 요청 진행 중')
  changing = true
  check?.abort()
  try {
    const result = await authService.login(request)
    if (result.status === 'authenticated') {
      invalidateSessionRequests()
      publish(result)
      channel?.postMessage('refresh')
    }
    return result
  } finally { changing = false }
}

export async function logout() {
  if (changing) throw new Error('인증 요청 진행 중')
  changing = true
  check?.abort()
  try {
    await authApi.logout()
    clearSession(false)
    channel?.postMessage('refresh')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401 && (error.code === 'LOGIN_REQUIRED' || error.code === 'SESSION_EXPIRED')) {
      clearSession(error.code === 'SESSION_EXPIRED')
    }
    throw error
  } finally { changing = false }
}

export const getSession = () => state
export function subscribeSession(listener: () => void) {
  listeners.add(listener)
  return () => { listeners.delete(listener) }
}

export function startSession() {
  if (!liveAuth || started) return
  started = true
  sessionEvents.addEventListener('LOGIN_REQUIRED', () => clearSession(false))
  sessionEvents.addEventListener('SESSION_EXPIRED', () => clearSession(true))
  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel('hanseo-session')
    channel.onmessage = () => { check?.abort(); void restoreSession() }
  }
  // Recheck on return or interaction. Polling /me while idle would prolong the server session.
  function checkAfterIdle() {
    if (state.status === 'authenticated' && Date.now() - verifiedAt >= idleTimeoutMs) void restoreSession()
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkAfterIdle() })
  window.addEventListener('pointerdown', checkAfterIdle, true)
  window.addEventListener('keydown', checkAfterIdle, true)
  window.addEventListener('pageshow', event => { if (event.persisted) void restoreSession() })
  void restoreSession()
}
