import type { ApiId } from '../types/api'
import type { ApiCreatedLostItem, ApiLostItemDetail, ApiLostItemRequest } from '../types/studentApi'
import { toApiDateTime } from '../utils/apiDateTime'
import { apiRequest } from './apiClient'
import { catalogApi } from './catalog'

export function readLostReportCatalog(signal: AbortSignal) {
  return Promise.all([catalogApi.listCategories(signal), catalogApi.listBuildings(signal)])
    .then(([categories, buildings]) => ({ categories, buildings }))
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

  update(lostItemId: ApiId, request: ApiLostItemRequest, signal?: AbortSignal) {
    return apiRequest<ApiLostItemDetail>(`/api/lost-items/${lostItemId}`, { method: 'PUT', json: toLostItemBody(request), signal })
  },

  async remove(lostItemId: ApiId, signal?: AbortSignal): Promise<void> {
    await apiRequest<null>(`/api/lost-items/${lostItemId}`, { method: 'DELETE', signal })
  },

  close(lostItemId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiLostItemDetail>(`/api/lost-items/${lostItemId}/close`, { method: 'PATCH', json: {}, signal })
  },
}
