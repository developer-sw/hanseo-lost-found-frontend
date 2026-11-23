import type { ApiId } from '../types/api'
import type { LostReportRequest } from '../types/lostReport'
import type { ApiCreatedLostItem, ApiLostItemDetail, ApiLostItemRequest } from '../types/studentApi'
import { toApiDateTime } from '../utils/apiDateTime'
import { apiRequest } from './apiClient'

export type CreateLostReportResult =
  | { status: 'unavailable' }
  | { status: 'created'; reportId: string }

export const lostReportService = {
  async create(_request: LostReportRequest): Promise<CreateLostReportResult> {
    return { status: 'unavailable' }
  },
}

function toLostItemBody(request: ApiLostItemRequest): ApiLostItemRequest {
  const { itemName, categoryId, lostAt, buildingId, locationDetail, description } = request
  return { itemName, categoryId, lostAt: toApiDateTime(lostAt), buildingId, locationDetail, description }
}

export const lostItemsApi = {
  create(request: ApiLostItemRequest, signal?: AbortSignal) {
    return apiRequest<ApiCreatedLostItem>('/api/lost-items', { method: 'POST', json: toLostItemBody(request), signal })
  },

  getById(lostItemId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiLostItemDetail>(`/api/lost-items/${lostItemId}`, { signal })
  },

  async update(lostItemId: ApiId, request: ApiLostItemRequest, signal?: AbortSignal): Promise<void> {
    await apiRequest<unknown>(`/api/lost-items/${lostItemId}`, { method: 'PUT', json: toLostItemBody(request), signal })
  },

  async remove(lostItemId: ApiId, signal?: AbortSignal): Promise<void> {
    await apiRequest<unknown>(`/api/lost-items/${lostItemId}`, { method: 'DELETE', signal })
  },

  async close(lostItemId: ApiId, signal?: AbortSignal): Promise<void> {
    await apiRequest<unknown>(`/api/lost-items/${lostItemId}/close`, { method: 'PATCH', json: {}, signal })
  },
}
