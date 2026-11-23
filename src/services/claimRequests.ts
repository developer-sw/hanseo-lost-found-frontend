import type { ApiId } from '../types/api'
import type { ClaimRequest, CreateClaimRequestResult, ListLinkableLostReportsResult } from '../types/claimRequest'
import type { ApiClaimCreateRequest, ApiCreatedClaim } from '../types/studentApi'
import { apiRequest } from './apiClient'

export const claimRequestService = {
  async create(_request: ClaimRequest): Promise<CreateClaimRequestResult> {
    return { status: 'unavailable' }
  },

  async listLinkableLostReports(): Promise<ListLinkableLostReportsResult> {
    return { status: 'unavailable' }
  },
}

export const claimsApi = {
  create(foundItemId: ApiId, request: ApiClaimCreateRequest, signal?: AbortSignal) {
    const { ownershipEvidence, lostItemId } = request
    return apiRequest<ApiCreatedClaim>(`/api/found-items/${foundItemId}/claims`, {
      method: 'POST', json: { ownershipEvidence, lostItemId }, signal,
    })
  },

  async cancel(claimId: ApiId, signal?: AbortSignal): Promise<void> {
    await apiRequest<unknown>(`/api/claims/${claimId}/cancel`, { method: 'PATCH', json: {}, signal })
  },
}
