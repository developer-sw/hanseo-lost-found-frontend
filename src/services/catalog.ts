import type { ApiBuilding, ApiCategory } from '../types/studentApi'
import { apiRequest } from './apiClient'

export const catalogApi = {
  listCategories(signal?: AbortSignal) {
    return apiRequest<readonly ApiCategory[]>('/api/categories', { signal })
  },

  listBuildings(signal?: AbortSignal) {
    return apiRequest<readonly ApiBuilding[]>('/api/buildings', { signal })
  },
}
