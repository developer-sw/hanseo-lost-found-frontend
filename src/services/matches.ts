import type { ApiId } from '../types/api'
import type { ApiLostItemMatches } from '../types/studentApi'
import { toMatchCandidateView } from '../utils/studentApiAdapters'
import { apiRequest } from './apiClient'

export function toMatchCandidates(response: ApiLostItemMatches) {
  if (!Array.isArray(response?.matches)) throw new TypeError('추천 목록을 확인할 수 없습니다.')
  return response.matches.slice(0, 3).map(toMatchCandidateView)
}

export const matchesApi = {
  getByReportId(lostItemId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiLostItemMatches>(`/api/lost-items/${lostItemId}/matches`, { signal })
  },
}
