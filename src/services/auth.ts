import type { AuthUser, LoginRequest, StudentRegistrationRequest } from '../types/auth'
import type { ApiAuthUser, ApiLoginRequest, ApiStudentSignupRequest, ApiStudentSignupResult } from '../types/studentApi'
import { ApiError, apiRequest } from './apiClient'
import { liveAuth } from './config'
import { toApiLoginRequest, toApiStudentSignupRequest, toAuthUserView } from '../utils/studentApiAdapters'

export type LoginResult =
  | { status: 'unavailable' }
  | { status: 'invalid-credentials' }
  | { status: 'authenticated'; user: AuthUser }

export type RegistrationResult =
  | { status: 'unavailable' }
  | { status: 'duplicate-student-id' }
  | { status: 'registered' }

export const authService = {
  async login(request: LoginRequest): Promise<LoginResult> {
    if (!liveAuth) return { status: 'unavailable' }
    try {
      const user = toAuthUserView(await authApi.login(toApiLoginRequest(request)))
      return { status: 'authenticated', user }
    } catch (error) {
      if (error instanceof ApiError && error.kind === 'invalid-credentials') return { status: 'invalid-credentials' }
      throw error
    }
  },

  async registerStudent(request: StudentRegistrationRequest): Promise<RegistrationResult> {
    if (!liveAuth) return { status: 'unavailable' }
    try {
      const result = await authApi.registerStudent(toApiStudentSignupRequest(request))
      if (result.studentId !== request.studentId) throw new Error('가입 응답의 학번을 확인할 수 없습니다.')
      return { status: 'registered' }
    } catch (error) {
      if (error instanceof ApiError && error.code === 'STUDENT_ID_DUPLICATE') return { status: 'duplicate-student-id' }
      throw error
    }
  },
}

export const authApi = {
  login(request: ApiLoginRequest, signal?: AbortSignal) {
    const { role, loginId, password } = request
    return apiRequest<ApiAuthUser>('/api/auth/login', { method: 'POST', json: { role, loginId, password }, signal })
  },

  registerStudent(request: ApiStudentSignupRequest, signal?: AbortSignal) {
    const { studentId, password, name, department, phone } = request
    return apiRequest<ApiStudentSignupResult>('/api/auth/signup', {
      method: 'POST', json: { studentId, password, name, department, phone }, signal,
    })
  },

  getMe(signal?: AbortSignal) {
    return apiRequest<ApiAuthUser>('/api/auth/me', { signal })
  },

  async logout(signal?: AbortSignal): Promise<void> {
    await apiRequest<null>('/api/auth/logout', { method: 'POST', json: {}, signal })
  },
}
