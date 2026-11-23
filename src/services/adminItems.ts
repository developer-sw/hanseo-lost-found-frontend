import type { ApiAdminFoundItem, ApiAdminFoundItemDetail, ApiAdminItemsQuery } from '../types/adminApi'
import type { AdminItemDetailResult, AdminItemsResult, AdminItemStatusFilter } from '../types/adminItems'
import type { ApiId, ApiPage } from '../types/api'
import { apiRequest } from './apiClient'

export const adminItemsService = {
  async list(_filter: AdminItemStatusFilter): Promise<AdminItemsResult> {
    return { status: 'unavailable' }
  },

  async getById(_id: string): Promise<AdminItemDetailResult> {
    return { status: 'unavailable' }
  },
}

export const adminItemsApi = {
  list(query: ApiAdminItemsQuery = {}, signal?: AbortSignal) {
    return apiRequest<ApiPage<ApiAdminFoundItem>>('/api/admin/found-items', { query: { ...query }, signal })
  },

  getById(foundItemId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiAdminFoundItemDetail>(`/api/admin/found-items/${foundItemId}`, { signal })
  },
}
