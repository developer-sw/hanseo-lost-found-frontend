import type { ApiAdminClaimApproval, ApiAdminClaimGroup, ApiAdminClaimRejectRequest, ApiAdminClaimRejection, ApiAdminClaimsQuery } from '../types/adminApi'
import type { ApiId } from '../types/api'
import type {
  AdminClaimApprovalResult,
  AdminClaimRejectionResult,
  AdminClaimsQuery,
  AdminClaimsResult,
} from '../types/adminClaims'
import { apiRequest } from './apiClient'
import { adminReadFailure, adminResourceId, adminReviewFailure } from './adminErrors'
import { toAdminClaimApproval, toAdminClaimGroup, toAdminClaimRejection } from '../utils/adminApiAdapters'

export const adminClaimsService = {
  async list({ foundItemId, claimStatus }: AdminClaimsQuery, signal?: AbortSignal): Promise<AdminClaimsResult> {
    try {
      const rows = foundItemId !== undefined
        ? [await adminClaimsApi.getByFoundItemId(adminResourceId(foundItemId), signal)]
        : await adminClaimsApi.list({ claimStatus }, signal)
      return { status: 'ready', groups: rows.map(toAdminClaimGroup) }
    } catch (error) {
      return adminReadFailure(error)
    }
  },

  async approve(id: string): Promise<AdminClaimApprovalResult> {
    try {
      const claimId = adminResourceId(id)
      return toAdminClaimApproval(await adminClaimsApi.approve(claimId), claimId)
    } catch (error) {
      return adminReviewFailure(error)
    }
  },

  async reject(id: string, reason = ''): Promise<AdminClaimRejectionResult> {
    if (reason.length > 255) throw new RangeError('거절 사유는 255자까지 입력할 수 있습니다.')
    try {
      const claimId = adminResourceId(id)
      const body = reason.trim() ? { reason: reason.trim() } : {}
      return toAdminClaimRejection(await adminClaimsApi.reject(claimId, body), claimId)
    } catch (error) {
      return adminReviewFailure(error)
    }
  },
}

export const adminClaimsApi = {
  list(query: ApiAdminClaimsQuery = {}, signal?: AbortSignal) {
    return apiRequest<ApiAdminClaimGroup[]>('/api/admin/claims', { query: { ...query }, signal })
  },

  getByFoundItemId(foundItemId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiAdminClaimGroup>(`/api/admin/found-items/${foundItemId}/claims`, { signal })
  },

  approve(claimId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiAdminClaimApproval>(`/api/admin/claims/${claimId}/approve`, { method: 'POST', json: {}, signal })
  },

  reject(claimId: ApiId, request: ApiAdminClaimRejectRequest = {}, signal?: AbortSignal) {
    return apiRequest<ApiAdminClaimRejection>(`/api/admin/claims/${claimId}/reject`, { method: 'POST', json: request, signal })
  },
}
