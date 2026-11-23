import type { AuthUser, LoginRequest, StudentRegistrationRequest } from '../types/auth'
import type { ApiAuthUser, ApiLoginRequest, ApiStudentSignupRequest, ApiStudentSignupResult } from '../types/studentApi'
import { apiRequest } from './apiClient'

export type LoginResult =
  | { status: 'unavailable' }
  | { status: 'invalid-credentials' }
  | { status: 'authenticated'; user: AuthUser }

export type RegistrationResult =
  | { status: 'unavailable' }
  | { status: 'duplicate-student-id' }
  | { status: 'registered' }

export const authService = {
  async login(_request: LoginRequest): Promise<LoginResult> {
    return { status: 'unavailable' }
  },

  async registerStudent(_request: StudentRegistrationRequest): Promise<RegistrationResult> {
    return { status: 'unavailable' }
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
    await apiRequest<unknown>('/api/auth/logout', { method: 'POST', json: {}, signal })
  },
}
