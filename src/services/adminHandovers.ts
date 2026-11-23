import type { ApiAdminHandover, ApiAdminHandovers, ApiAdminHandoversQuery } from '../types/adminApi'
import type { AdminHandoverDetailResult, AdminHandoversQuery, AdminHandoversResult } from '../types/adminHandovers'
import type { ApiId } from '../types/api'
import { apiRequest } from './apiClient'

export const adminHandoversService = {
  async list(_query: AdminHandoversQuery): Promise<AdminHandoversResult> {
    return { status: 'unavailable' }
  },

  async getById(_handoverId: string): Promise<AdminHandoverDetailResult> {
    return { status: 'unavailable' }
  },
}

export const adminHandoversApi = {
  list(query: ApiAdminHandoversQuery = {}, signal?: AbortSignal) {
    return apiRequest<ApiAdminHandovers>('/api/admin/handovers', { query: { ...query }, signal })
  },

  getById(handoverId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiAdminHandover>(`/api/admin/handovers/${handoverId}`, { signal })
  },
}
