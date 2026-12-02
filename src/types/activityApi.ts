import type { ApiDateTime, ApiId } from './api'
import type { ClaimRequestStatus } from './claimRequest'
import type { HandoverRecord, HandoverStatus, HandoverWalkEstimate } from './handover'
import type { ApiBuilding, ApiFoundItemSummary } from './studentApi'

export interface ApiMyActivitySummary {
  lostItemCount: number
  foundItemCount: number
  claimCount: number
  activeHandoverId: ApiId | null
}

export interface ApiMyFoundItem extends ApiFoundItemSummary {
  claimCount: number
  handoverId: ApiId | null
}

export interface ApiMyClaim {
  claimId: ApiId
  status: ClaimRequestStatus
  requestedAt: ApiDateTime
  foundItem: Pick<ApiFoundItemSummary, 'foundItemId' | 'itemName' | 'imageUrl'>
  handoverId: ApiId | null
}

export type ApiHandoverRole = 'FINDER' | 'OWNER'
export type ApiHandoverBuilding = Pick<ApiBuilding, 'buildingId' | 'name'> & HandoverWalkEstimate

export interface ApiHandover {
  handoverId: ApiId
  status: HandoverStatus
  myRole: ApiHandoverRole
  serverNow: ApiDateTime
  claimId: ApiId
  claimStatus: HandoverRecord['claimStatus']
  item: Pick<ApiFoundItemSummary, 'foundItemId' | 'itemName' | 'categoryName' | 'buildingName' | 'imageUrl'> & {
    categoryId: ApiId
    status: HandoverRecord['item']['status']
  }
  finderReadyUntil: ApiDateTime | null
  ownerReadyUntil: ApiDateTime | null
  finderReady: boolean
  ownerReady: boolean
  building: ApiHandoverBuilding | null
  placeSetAt: ApiDateTime | null
  completedAt: ApiDateTime | null
}

export type ApiHandoverReadyRequest =
  | { lat: number; lng: number; buildingId?: never }
  | { buildingId: ApiId; lat?: never; lng?: never }

export type ApiNotificationType =
  | 'CLAIM_RECEIVED'
  | 'CLAIM_APPROVED'
  | 'CLAIM_REJECTED'
  | 'HANDOVER_STARTED'
  | 'HANDOVER_READY'
  | 'HANDOVER_PLACE_SET'
  | 'HANDOVER_DONE'

export interface ApiNotificationLink {
  kind: 'HANDOVER' | 'CLAIM' | 'FOUND_ITEM'
  id: ApiId
}

export interface ApiNotification {
  notificationId: ApiId
  type: ApiNotificationType
  message: string
  isRead: boolean
  createdAt: ApiDateTime
  link: ApiNotificationLink | null
}

export interface ApiUnreadCount {
  unreadCount: number
}

export interface ApiNotificationsMarkedRead {
  updatedCount: number
}
