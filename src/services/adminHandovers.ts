import type { ApiAdminHandover, ApiAdminHandovers, ApiAdminHandoversQuery } from '../types/adminApi'
import type { AdminHandoverDetailResult, AdminHandoversQuery, AdminHandoversResult } from '../types/adminHandovers'
import type { ApiId } from '../types/api'
import { apiRequest } from './apiClient'
import { adminReadFailure, adminResourceId } from './adminErrors'
import { toAdminHandover, toAdminHandoverApiStatus, toAdminHandoverList } from '../utils/adminApiAdapters'

export const adminHandoversService = {
  async list({ filter, from, to, foundItemId, handoverId }: AdminHandoversQuery, signal?: AbortSignal): Promise<AdminHandoversResult> {
    try {
      const list = toAdminHandoverList(await adminHandoversApi.list({ status: toAdminHandoverApiStatus(filter), from, to }, signal))
      let selectedId = handoverId
      if (foundItemId !== undefined && handoverId === undefined) {
        selectedId = list.items.find(row => row.item.id === foundItemId)?.handoverId
        if (!selectedId) return { status: 'not-found' }
      }
      return { status: 'ready', ...list, selectedId }
    } catch (error) {
      return adminReadFailure(error)
    }
  },

  async getById(id: string, signal?: AbortSignal): Promise<AdminHandoverDetailResult> {
    try {
      return { status: 'ready', handover: toAdminHandover(await adminHandoversApi.getById(adminResourceId(id), signal)) }
    } catch (error) {
      return adminReadFailure(error)
    }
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
