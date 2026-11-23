import type { AdminHandoverSummary, HandoverStatus } from './adminHandovers'
import type { ApiDateTime, ApiId } from './api'
import type { ClaimRequestStatus } from './claimRequest'
import type { FoundItemStatus } from './foundItem'
import type { ApiFoundItemSummary } from './studentApi'

export interface ApiAdminItemsQuery {
  status?: FoundItemStatus
  page?: number
  size?: number
}

export interface ApiAdminFoundItem extends ApiFoundItemSummary {
  createdAt: ApiDateTime
  claimCount: number
}

export interface ApiAdminFoundItemDetail extends ApiAdminFoundItem {
  description: string | null
  finder: { studentId: string; name: string }
}

export interface ApiAdminClaimsQuery {
  claimStatus?: ClaimRequestStatus
  foundItemId?: ApiId
}

export interface ApiAdminLinkedLostItem {
  lostItemId: ApiId
  itemName: string
  lostAt: ApiDateTime
  buildingName: string
}

export interface ApiAdminClaim {
  claimId: ApiId
  status: ClaimRequestStatus
  requestedAt: ApiDateTime
  student: { studentId: string; name: string; phone: string }
  ownershipEvidence: string
  lostItem: ApiAdminLinkedLostItem | null
  processedAt: ApiDateTime | null
}

export interface ApiAdminClaimGroup {
  item: ApiFoundItemSummary
  handoverId: ApiId | null
  claims: ApiAdminClaim[]
}

export interface ApiAdminClaimApproval {
  claimId: ApiId
  claimStatus: 'APPROVED'
  itemStatus: 'AWAITING_PICKUP'
  rejectedClaimIds: ApiId[]
  handover: { handoverId: ApiId; status: 'WAITING' }
  closedLostItemId: ApiId | null
}

export interface ApiAdminClaimRejectRequest {
  reason?: string
}

export interface ApiAdminClaimRejection {
  claimId: ApiId
  claimStatus: 'REJECTED'
  itemStatus: 'CLAIM_REQUESTED' | 'STORED'
}

export interface ApiAdminHandoversQuery {
  status?: HandoverStatus | 'ONGOING'
  /** Inclusive approval date, formatted YYYY-MM-DD. */
  from?: string
  /** Inclusive approval date, formatted YYYY-MM-DD. */
  to?: string
}

export interface ApiAdminHandover {
  handoverId: ApiId
  status: HandoverStatus
  item: Pick<ApiFoundItemSummary, 'foundItemId' | 'itemName' | 'imageUrl'> & { status: 'AWAITING_PICKUP' | 'CLAIMED' }
  claim: { claimId: ApiId; status: 'APPROVED' | 'COMPLETED'; approvedAt: ApiDateTime }
  finderName: string
  ownerName: string
  building: { buildingId: ApiId; name: string } | null
  finderReadyUntil: ApiDateTime | null
  ownerReadyUntil: ApiDateTime | null
  placeSetAt: ApiDateTime | null
  completedAt: ApiDateTime | null
}

export interface ApiAdminHandovers {
  summary: AdminHandoverSummary
  items: ApiAdminHandover[]
}
