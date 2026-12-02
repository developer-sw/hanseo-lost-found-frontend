import type { ApiId } from '../types/api'
import type { ClaimRequest, CreateClaimRequestResult, ListLinkableLostReportsResult } from '../types/claimRequest'
import type { ApiCancelledClaim, ApiClaimCreateRequest, ApiCreatedClaim } from '../types/studentApi'
import { toApiDateTime } from '../utils/apiDateTime'
import { toApiClaimCreateRequest } from '../utils/studentApiAdapters'
import { ApiError, apiRequest } from './apiClient'
import { myActivityApi } from './myActivity'

export const claimRequestService = {
  async create(request: ClaimRequest): Promise<Extract<CreateClaimRequestResult, { status: 'created' }>> {
    const { foundItemId, lostItemId, ownershipProof } = request
    const result = await claimsApi.create(Number(foundItemId), toApiClaimCreateRequest(ownershipProof, lostItemId === null ? null : Number(lostItemId)))
    if (!Number.isSafeInteger(result?.claimId) || result.claimId < 1 || result.status !== 'PENDING') {
      throw new ApiError('invalid-response', '신청 응답을 확인할 수 없습니다.')
    }
    return { status: 'created', claimRequestId: String(result.claimId), claimStatus: result.status }
  },

  async listLinkableLostReports(signal?: AbortSignal): Promise<Extract<ListLinkableLostReportsResult, { status: 'ready' }>> {
    const reports = await myActivityApi.listLostItems({ status: 'OPEN' }, signal)
    return {
      status: 'ready',
      reports: reports.filter(({ status }) => status === 'OPEN').map((report) => ({
        lostItemId: String(report.lostItemId), itemName: report.itemName, buildingName: report.buildingName,
        lostAt: toApiDateTime(report.lostAt), status: 'OPEN',
      })),
    }
  },
}

export const claimsApi = {
  create(foundItemId: ApiId, request: ApiClaimCreateRequest, signal?: AbortSignal) {
    const { ownershipEvidence, lostItemId } = request
    return apiRequest<ApiCreatedClaim>(`/api/found-items/${foundItemId}/claims`, {
      method: 'POST', json: { ownershipEvidence, lostItemId }, signal,
    })
  },

  cancel(claimId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiCancelledClaim>(`/api/claims/${claimId}/cancel`, { method: 'PATCH', json: {}, signal })
  },
}
