import type { ApiHandover, ApiHandoverReadyRequest } from '../types/activityApi'
import type { ApiId } from '../types/api'
import type { HandoverService } from '../types/handover'
import { apiRequest } from './apiClient'

export const handoverService: HandoverService = {
  connected: false,

  async getById() {
    return { status: 'unavailable' }
  },

  async listActive() {
    return { status: 'unavailable' }
  },

  async setReady() {
    return { status: 'unavailable' }
  },

  async resetPlace() {
    return { status: 'unavailable' }
  },

  async complete() {
    return { status: 'unavailable' }
  },

  async listBuildings() {
    return { status: 'unavailable' }
  },
}

export const handoversApi = {
  listActive(signal?: AbortSignal) {
    return apiRequest<readonly ApiHandover[]>('/api/me/handovers', { signal })
  },

  getById(handoverId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiHandover>(`/api/handovers/${handoverId}`, { signal })
  },

  setReady(handoverId: ApiId, request: ApiHandoverReadyRequest, signal?: AbortSignal) {
    return apiRequest<ApiHandover>(`/api/handovers/${handoverId}/ready`, { method: 'POST', json: request, signal })
  },

  resetPlace(handoverId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiHandover>(`/api/handovers/${handoverId}/reset`, { method: 'POST', json: {}, signal })
  },

  receive(handoverId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiHandover>(`/api/handovers/${handoverId}/receive`, { method: 'POST', json: {}, signal })
  },
}
