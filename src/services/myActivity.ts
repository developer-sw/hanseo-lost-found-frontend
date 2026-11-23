import { demoMyActivity } from '../data/demoMyActivity'
import type { ApiMyActivitySummary, ApiMyClaim, ApiMyFoundItem } from '../types/activityApi'
import type { LostReportRequest } from '../types/lostReport'
import type { FoundReportUpdateRequest, MyActivityMutationResult, MyActivityResult, MyActivitySource } from '../types/myActivity'
import type { ApiLostItemDetail, ApiLostItemStatus } from '../types/studentApi'
import { apiRequest } from './apiClient'

export const myActivityService = {
  async getActivity({ mode = 'demo', empty = false }: { mode?: MyActivitySource; empty?: boolean } = {}): Promise<MyActivityResult> {
    if (mode === 'api') return { status: 'sign-in-required' }

    const activity = empty ? { ...demoMyActivity, lostReports: [], foundReports: [], claims: [] } : demoMyActivity
    return { status: 'ready', source: 'demo', activity }
  },

  async updateLost(_id: string, _request: LostReportRequest): Promise<MyActivityMutationResult> {
    return { status: 'unavailable' }
  },

  async updateFound(_id: string, _request: FoundReportUpdateRequest): Promise<MyActivityMutationResult> {
    return { status: 'unavailable' }
  },

  async deleteLost(_id: string): Promise<MyActivityMutationResult> {
    return { status: 'unavailable' }
  },

  async deleteFound(_id: string): Promise<MyActivityMutationResult> {
    return { status: 'unavailable' }
  },

  async cancelClaim(_id: string): Promise<MyActivityMutationResult> {
    return { status: 'unavailable' }
  },
}

export const myActivityApi = {
  getSummary(signal?: AbortSignal) {
    return apiRequest<ApiMyActivitySummary>('/api/me/summary', { signal })
  },

  listLostItems({ status }: { status?: ApiLostItemStatus } = {}, signal?: AbortSignal) {
    return apiRequest<readonly ApiLostItemDetail[]>('/api/me/lost-items', { query: { status }, signal })
  },

  listFoundItems(signal?: AbortSignal) {
    return apiRequest<readonly ApiMyFoundItem[]>('/api/me/found-items', { signal })
  },

  listClaims(signal?: AbortSignal) {
    return apiRequest<readonly ApiMyClaim[]>('/api/me/claims', { signal })
  },
}
