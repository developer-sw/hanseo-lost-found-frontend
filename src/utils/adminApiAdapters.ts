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
import { toApiDateTime } from './apiDateTime'
import { toFoundItemCard } from './studentApiAdapters'

export function toAdminItemApiStatus(filter: AdminItemStatusFilter): ApiAdminItemsQuery['status'] {
  return filter === 'all' ? undefined : filter
}

function toAdminFoundItem(item: ApiAdminFoundItem) {
  return {
    ...toFoundItemCard(item),
    registeredAt: toApiDateTime(item.createdAt),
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
    requestedAt: toApiDateTime(claim.requestedAt),
    status: claim.status,
    ownershipProof: claim.ownershipEvidence,
    linkedLostItemId: lostItem ? String(lostItem.lostItemId) : null,
    linkedLostItem: lostItem ? {
      id: String(lostItem.lostItemId),
      name: lostItem.itemName,
      lostAt: toApiDateTime(lostItem.lostAt),
      building: lostItem.buildingName,
    } : null,
    processedAt: claim.processedAt ? toApiDateTime(claim.processedAt) : null,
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

function isResourceId(value: unknown) {
  return typeof value === 'number' && Number.isSafeInteger(value) && value > 0
}

export function toAdminClaimApproval(result: ApiAdminClaimApproval, expectedId: number): Extract<AdminClaimApprovalResult, { status: 'approved' }> {
  if (result?.claimId !== expectedId || result.claimStatus !== 'APPROVED' || result.itemStatus !== 'AWAITING_PICKUP'
    || result.handover?.status !== 'WAITING' || !isResourceId(result.handover.handoverId)
    || !Array.isArray(result.rejectedClaimIds) || !result.rejectedClaimIds.every(isResourceId)
    || (result.closedLostItemId !== null && !isResourceId(result.closedLostItemId))) {
    throw new TypeError('주인 확정 응답을 확인할 수 없습니다.')
  }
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

export function toAdminClaimRejection(result: ApiAdminClaimRejection, expectedId: number): Extract<AdminClaimRejectionResult, { status: 'rejected' }> {
  if (result?.claimId !== expectedId || result.claimStatus !== 'REJECTED'
    || (result.itemStatus !== 'CLAIM_REQUESTED' && result.itemStatus !== 'STORED')) {
    throw new TypeError('신청 거절 응답을 확인할 수 없습니다.')
  }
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
      confirmedAt: toApiDateTime(claim.approvedAt),
    },
    finderName: handover.finderName,
    buildingId: building ? String(building.buildingId) : undefined,
    buildingName: building?.name,
    finderReadyUntil: handover.finderReadyUntil ? toApiDateTime(handover.finderReadyUntil) : null,
    ownerReadyUntil: handover.ownerReadyUntil ? toApiDateTime(handover.ownerReadyUntil) : null,
    placeSetAt: handover.placeSetAt ? toApiDateTime(handover.placeSetAt) : undefined,
    completedAt: handover.completedAt ? toApiDateTime(handover.completedAt) : undefined,
  }
}

export function toAdminHandoverList(list: ApiAdminHandovers) {
  return { summary: list.summary, items: list.items.map(toAdminHandover) }
}
