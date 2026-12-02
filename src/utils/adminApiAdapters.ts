import { resolveApiImageUrl } from '../services/config'
import type {
  ApiAdminClaim,
  ApiAdminClaimApproval,
  ApiAdminClaimGroup,
  ApiAdminClaimRejection,
  ApiAdminFoundItem,
  ApiAdminFoundItemDetail,
  ApiAdminHandover,
  ApiAdminHandovers,
  ApiAdminHandoversQuery,
  ApiAdminItemsQuery,
} from '../types/adminApi'
import type { AdminClaimApprovalResult, AdminClaimRejectionResult } from '../types/adminClaims'
import type { AdminHandoverFilter } from '../types/adminHandovers'
import type { AdminItemStatusFilter } from '../types/adminItems'
import type { ApiPage } from '../types/api'
import { toFoundItemCard } from './studentApiAdapters'

export function toAdminItemApiStatus(filter: AdminItemStatusFilter): ApiAdminItemsQuery['status'] {
  return filter === 'all' ? undefined : filter
}

function toAdminFoundItem(item: ApiAdminFoundItem) {
  return {
    ...toFoundItemCard(item),
    registeredAt: item.createdAt,
    claimCount: item.claimCount,
  }
}

export function toAdminFoundItemPage(page: ApiPage<ApiAdminFoundItem>) {
  return { ...page, items: page.items.map(toAdminFoundItem) }
}

export function toAdminFoundItemDetail(item: ApiAdminFoundItemDetail) {
  return {
    ...toAdminFoundItem(item),
    description: item.description ?? undefined,
    finder: item.finder,
  }
}

function toAdminClaim(claim: ApiAdminClaim) {
  const { lostItem } = claim
  return {
    id: String(claim.claimId),
    applicant: { name: claim.student.name, accountId: claim.student.studentId },
    requestedAt: claim.requestedAt,
    status: claim.status,
    ownershipProof: claim.ownershipEvidence,
    linkedLostItemId: lostItem ? String(lostItem.lostItemId) : null,
    linkedLostItem: lostItem ? {
      id: String(lostItem.lostItemId),
      name: lostItem.itemName,
      lostAt: lostItem.lostAt,
      building: lostItem.buildingName,
    } : null,
    processedAt: claim.processedAt,
  }
}

export function toAdminClaimGroup(group: ApiAdminClaimGroup) {
  return {
    // A3's item summary has neither a registration timestamp nor a category ID.
    item: toFoundItemCard(group.item),
    handoverId: group.handoverId === null ? undefined : String(group.handoverId),
    claims: group.claims.map(toAdminClaim),
  }
}

export function toAdminClaimApproval(result: ApiAdminClaimApproval): Extract<AdminClaimApprovalResult, { status: 'approved' }> {
  return {
    status: 'approved',
    claimId: String(result.claimId),
    claimStatus: result.claimStatus,
    itemStatus: result.itemStatus,
    rejectedClaimIds: result.rejectedClaimIds.map(String),
    handover: { id: String(result.handover.handoverId), status: result.handover.status },
    closedLostItemId: result.closedLostItemId === null ? null : String(result.closedLostItemId),
  }
}

export function toAdminClaimRejection(result: ApiAdminClaimRejection): Extract<AdminClaimRejectionResult, { status: 'rejected' }> {
  return { ...result, status: 'rejected', claimId: String(result.claimId) }
}

export function toAdminHandoverApiStatus(filter: AdminHandoverFilter): ApiAdminHandoversQuery['status'] {
  if (filter === 'all') return undefined
  return filter === 'ongoing' ? 'ONGOING' : filter
}

export function toAdminHandover(handover: ApiAdminHandover) {
  const { item, claim, building } = handover
  return {
    handoverId: String(handover.handoverId),
    status: handover.status,
    item: {
      id: String(item.foundItemId),
      name: item.itemName,
      image: resolveApiImageUrl(item.imageUrl),
      status: item.status,
    },
    claim: {
      id: String(claim.claimId),
      applicantName: handover.ownerName,
      status: claim.status,
      confirmedAt: claim.approvedAt,
    },
    finderName: handover.finderName,
    buildingId: building ? String(building.buildingId) : undefined,
    buildingName: building?.name,
    finderReadyUntil: handover.finderReadyUntil,
    ownerReadyUntil: handover.ownerReadyUntil,
    placeSetAt: handover.placeSetAt ?? undefined,
    completedAt: handover.completedAt ?? undefined,
  }
}

export function toAdminHandoverList(list: ApiAdminHandovers) {
  return { summary: list.summary, items: list.items.map(toAdminHandover) }
}
