import type { ApiBuilding, ApiCategory } from '../types/studentApi'
import { apiRequest } from './apiClient'

export interface ReportCatalog {
  categories: readonly ApiCategory[]
  buildings: readonly ApiBuilding[]
}

export const catalogApi = {
  listCategories(signal?: AbortSignal) {
    return apiRequest<readonly ApiCategory[]>('/api/categories', { signal })
  },

  listBuildings(signal?: AbortSignal) {
    return apiRequest<readonly ApiBuilding[]>('/api/buildings', { signal })
  },
}

export async function readReportCatalog(signal: AbortSignal): Promise<ReportCatalog> {
  const [categories, buildings] = await Promise.all([catalogApi.listCategories(signal), catalogApi.listBuildings(signal)])
  return { categories, buildings }
}
