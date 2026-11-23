import type { ApiAdminClaimApproval, ApiAdminClaimGroup, ApiAdminClaimRejectRequest, ApiAdminClaimRejection, ApiAdminClaimsQuery } from '../types/adminApi'
import type { ApiId } from '../types/api'
import type {
  AdminClaimApprovalResult,
  AdminClaimRejectionResult,
  AdminClaimsQuery,
  AdminClaimsResult,
} from '../types/adminClaims'
import { apiRequest } from './apiClient'

export const adminClaimsService = {
  async list(_query: AdminClaimsQuery): Promise<AdminClaimsResult> {
    return { status: 'unavailable' }
  },

  // One server request will confirm the owner and apply all linked status changes atomically.
  async approve(_claimId: string): Promise<AdminClaimApprovalResult> {
    return { status: 'unavailable' }
  },

  async reject(_claimId: string): Promise<AdminClaimRejectionResult> {
    return { status: 'unavailable' }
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
