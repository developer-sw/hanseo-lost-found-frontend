import type { ApiAdminFoundItem, ApiAdminFoundItemDetail, ApiAdminItemsQuery } from '../types/adminApi'
import type { AdminItemDetailResult, AdminItemsResult, AdminItemStatusFilter } from '../types/adminItems'
import type { ApiId, ApiPage } from '../types/api'
import { apiRequest } from './apiClient'
import { adminDashboardApi } from './adminDashboard'
import { adminReadFailure, adminResourceId } from './adminErrors'
import { toAdminFoundItemDetail, toAdminFoundItemPage, toAdminItemApiStatus } from '../utils/adminApiAdapters'

export const adminItemsService = {
  async list(filter: AdminItemStatusFilter, page: number, signal: AbortSignal): Promise<AdminItemsResult> {
    const [rows, summary] = await Promise.all([
      adminItemsApi.list({ status: toAdminItemApiStatus(filter), page, size: 20 }, signal),
      adminDashboardApi.getSummary(signal),
    ])
    const { items, ...pagination } = toAdminFoundItemPage(rows)
    return { status: 'ready', items, summary, pagination }
  },

  async getById(id: string, signal?: AbortSignal): Promise<AdminItemDetailResult> {
    try {
      const row = await adminItemsApi.getById(adminResourceId(id), signal)
      return { status: 'ready', item: toAdminFoundItemDetail(row) }
    } catch (error) {
      return adminReadFailure(error)
    }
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
