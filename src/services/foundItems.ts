import { demoFoundItemDetails } from '../data/foundItems'
import { demoMyClaimFoundItems } from '../data/demoMyActivity'
import type { ApiId } from '../types/api'
import type { FoundItemDetailResult } from '../types/foundItem'
import type {
  ApiCreatedFoundItem, ApiFoundItemCreateRequest, ApiFoundItemDetail, ApiFoundItemSearchQuery,
  ApiFoundItemUpdateRequest, ApiFoundItemsPage,
} from '../types/studentApi'
import { toFoundItemDetailView, toFoundItemFormData, toFoundItemPage } from '../utils/studentApiAdapters'
import { apiRequest } from './apiClient'

export const readFoundItems = {
  async list(query: ApiFoundItemSearchQuery, signal: AbortSignal) {
    return toFoundItemPage(await foundItemsApi.list(query, signal))
  },

  async detail(id: number, signal: AbortSignal) {
    return toFoundItemDetailView(await foundItemsApi.getById(id, signal))
  },
}

export const foundItemService = {
  async getById(id: string): Promise<FoundItemDetailResult> {
    const item = demoFoundItemDetails.find((detail) => detail.id === id)
      ?? demoMyClaimFoundItems.find((detail) => detail.id === id)

    return item ? { status: 'ready', item, source: 'demo' } : { status: 'not-found' }
  },
}

export const foundItemsApi = {
  list(query: ApiFoundItemSearchQuery = {}, signal?: AbortSignal) {
    return apiRequest<ApiFoundItemsPage>('/api/found-items', { query: { ...query }, signal })
  },

  getById(foundItemId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiFoundItemDetail>(`/api/found-items/${foundItemId}`, { signal })
  },

  create(request: ApiFoundItemCreateRequest, signal?: AbortSignal) {
    return apiRequest<ApiCreatedFoundItem>('/api/found-items', { method: 'POST', form: toFoundItemFormData(request), signal })
  },

  async update(foundItemId: ApiId, request: ApiFoundItemUpdateRequest, signal?: AbortSignal): Promise<void> {
    await apiRequest<null>(`/api/found-items/${foundItemId}`, { method: 'PUT', form: toFoundItemFormData(request), signal })
  },

  async remove(foundItemId: ApiId, signal?: AbortSignal): Promise<void> {
    await apiRequest<null>(`/api/found-items/${foundItemId}`, { method: 'DELETE', signal })
  },
}
