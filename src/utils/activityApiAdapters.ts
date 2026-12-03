import { getHandoverPath } from '../app/handoverRoutes'
import { getMyActivityPath } from '../app/myActivityRoutes'
import { validCoordinates } from '../services/handoverLocation'
import { resolveApiImageUrl } from '../services/config'
import type { ApiHandover, ApiHandoverBuilding, ApiHandoverReadyRequest, ApiMyActivitySummary, ApiMyClaim, ApiMyFoundItem, ApiNotification, ApiNotificationLink } from '../types/activityApi'
import type { HandoverPlace, HandoverReadyInput, HandoverRole } from '../types/handover'
import { toApiDateTime } from './apiDateTime'
import { getHandoverReadiness } from './handover'
import { toFoundItemCard, toUiFoundCategory } from './studentApiAdapters'

export function toMyActivitySummary({ lostItemCount, foundItemCount, claimCount, activeHandoverId }: ApiMyActivitySummary) {
  return { lostItemCount, foundItemCount, claimCount, activeHandoverId: activeHandoverId === null ? null : String(activeHandoverId) }
}

export function toMyFoundItemView(item: ApiMyFoundItem) {
  return {
    ...toFoundItemCard(item),
    claimCount: item.claimCount,
    handoverId: item.handoverId === null ? null : String(item.handoverId),
  }
}

export function toMyClaimView({ claimId, status, requestedAt, foundItem, handoverId }: ApiMyClaim) {
  const foundItemId = String(foundItem.foundItemId)
  return {
    id: String(claimId),
    foundItemId,
    status,
    requestedAt: toApiDateTime(requestedAt),
    item: { id: foundItemId, name: foundItem.itemName, image: resolveApiImageUrl(foundItem.imageUrl) },
    handoverId: handoverId === null ? null : String(handoverId),
  }
}

export function toHandoverReadyRequest(input: HandoverReadyInput): ApiHandoverReadyRequest {
  if (input.type === 'gps') {
    if (!validCoordinates(input.latitude, input.longitude)) throw new TypeError('Invalid handover coordinates')
    return { lat: input.latitude, lng: input.longitude }
  }

  const buildingId = Number(input.buildingId)
  if (!/^[1-9]\d*$/.test(input.buildingId) || !Number.isSafeInteger(buildingId)) throw new TypeError('Invalid API building ID')
  return { buildingId }
}

function toHandoverPlace({ buildingId, name, method, myWalkSeconds, otherWalkSeconds }: ApiHandoverBuilding) {
  function minutes(seconds: number | null) {
    return method === 'WALK_GRAPH' && seconds !== null && Number.isFinite(seconds) && seconds >= 0 ? Math.ceil(seconds / 60) : null
  }
  return {
    id: String(buildingId),
    name,
    method,
    myWalkSeconds,
    otherWalkSeconds,
    myWalkMinutes: minutes(myWalkSeconds),
    otherWalkMinutes: minutes(otherWalkSeconds),
  } satisfies HandoverPlace
}

export function toHandoverView(data: ApiHandover) {
  if (data.myRole !== 'FINDER' && data.myRole !== 'OWNER') throw new TypeError('Invalid handover role')

  const role: HandoverRole = data.myRole === 'FINDER' ? 'finder' : 'owner'
  const serverNow = toApiDateTime(data.serverNow)
  const serverNowMs = Date.parse(serverNow)
  const finderReadyUntil = data.finderReadyUntil === null ? null : toApiDateTime(data.finderReadyUntil)
  const ownerReadyUntil = data.ownerReadyUntil === null ? null : toApiDateTime(data.ownerReadyUntil)

  return {
    role,
    serverNow,
    handover: {
      handoverId: String(data.handoverId),
      status: data.status,
      claimId: String(data.claimId),
      claimStatus: data.claimStatus,
      item: {
        id: String(data.item.foundItemId),
        name: data.item.itemName,
        building: data.item.buildingName,
        category: toUiFoundCategory(data.item.categoryName),
        categoryId: data.item.categoryId,
        categoryName: data.item.categoryName,
        image: resolveApiImageUrl(data.item.imageUrl),
        status: data.item.status,
      },
      finderReady: data.finderReady,
      ownerReady: data.ownerReady,
      finderReadyUntil,
      ownerReadyUntil,
      building: data.building === null ? null : toHandoverPlace(data.building),
      placeSetAt: data.placeSetAt === null ? null : toApiDateTime(data.placeSetAt),
      completedAt: data.completedAt === null ? null : toApiDateTime(data.completedAt),
    },
    remainingSeconds: {
      finder: data.finderReady ? getHandoverReadiness(finderReadyUntil, serverNowMs).remainingSeconds : 0,
      owner: data.ownerReady ? getHandoverReadiness(ownerReadyUntil, serverNowMs).remainingSeconds : 0,
    },
  }
}

const notificationLink: Record<ApiNotificationLink['kind'], (id: string) => string> = {
  HANDOVER: getHandoverPath,
  CLAIM: id => getMyActivityPath('claims', { notificationTarget: id }),
  FOUND_ITEM: id => getMyActivityPath('found', { notificationTarget: id }),
}

export function toNotificationView({ notificationId, type, message, isRead, createdAt, link }: ApiNotification) {
  const supportedLink = link && Object.hasOwn(notificationLink, link.kind) && Number.isSafeInteger(link.id) && link.id > 0
  return {
    id: String(notificationId),
    type,
    message,
    isRead,
    createdAt: toApiDateTime(createdAt),
    link: supportedLink ? {
      kind: link.kind,
      id: String(link.id),
      href: notificationLink[link.kind](String(link.id)),
    } : null,
  }
}
