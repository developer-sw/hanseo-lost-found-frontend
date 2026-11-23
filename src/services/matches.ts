import type { ApiId } from '../types/api'
import type { MatchRequestResult } from '../types/match'
import type { ApiLostItemMatches } from '../types/studentApi'
import { apiRequest } from './apiClient'

export const matchService = {
  async getByReportId(_reportId: string): Promise<MatchRequestResult> {
    // Map the authenticated API's 403 to forbidden and 404 to not-found when connected.
    return { status: 'unavailable' }
  },
}

export const matchesApi = {
  getByReportId(lostItemId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiLostItemMatches>(`/api/lost-items/${lostItemId}/matches`, { signal })
  },
}
