import type { HandoverStatus } from './adminHandovers'
import type { FoundItemDetail } from './foundItem'

export type { HandoverStatus }

export type HandoverRole = 'finder' | 'owner'

export interface HandoverBuilding {
  id: string
  name: string
}

export type HandoverWalkEstimate =
  | { method: 'WALK_GRAPH'; myWalkSeconds: number; otherWalkSeconds: number }
  | { method: 'STRAIGHT_LINE'; myWalkSeconds: null; otherWalkSeconds: null }

// The offline demo only provides the building's ID and name.
export interface HandoverPlace extends HandoverBuilding {
  method?: HandoverWalkEstimate['method']
  myWalkSeconds?: number | null
  otherWalkSeconds?: number | null
  myWalkMinutes?: number | null
  otherWalkMinutes?: number | null
}

export interface HandoverRecord {
  handoverId: string
  item: Pick<FoundItemDetail, 'id' | 'name' | 'building' | 'image'> & { category?: FoundItemDetail['category']; categoryName?: string; status: 'AWAITING_PICKUP' | 'CLAIMED' }
  claimId: string
  claimStatus: 'APPROVED' | 'COMPLETED'
  status: HandoverStatus
  finderReady?: boolean
  ownerReady?: boolean
  finderReadyUntil: string | null
  ownerReadyUntil: string | null
  building: HandoverPlace | null
  placeSetAt: string | null
  completedAt: string | null
}

export interface HandoverSnapshot {
  handover: HandoverRecord
  role: HandoverRole
  serverNow: string
}

export type HandoverFailure = {
  code?: string
  status: 'unavailable' | 'sign-in-required' | 'expired' | 'forbidden' | 'not-found' | 'conflict' | 'network-error' | 'error'
}

export type HandoverResult = { status: 'ready'; snapshot: HandoverSnapshot } | HandoverFailure
export type HandoverViewState = HandoverResult | { status: 'loading' }
export type HandoverAction = 'ready' | 'reset' | 'complete'

export type HandoverReadyInput =
  | { type: 'gps'; latitude: number; longitude: number }
  | { type: 'building'; buildingId: string }

export type HandoverLocationFailure = {
  status: 'unsupported' | 'insecure-context' | 'permission-denied' | 'timeout' | 'position-unavailable' | 'aborted'
}

export type HandoverActionError = HandoverFailure | HandoverLocationFailure
export type HandoverLocationResult = { status: 'ready'; input: Extract<HandoverReadyInput, { type: 'gps' }> } | HandoverLocationFailure

export interface HandoverService {
  getById(id: string, signal: AbortSignal): Promise<HandoverSnapshot>
  listActive(signal: AbortSignal): Promise<readonly HandoverSnapshot[]>
  setReady(id: string, input: HandoverReadyInput, signal: AbortSignal): Promise<HandoverSnapshot>
  resetPlace(id: string, signal: AbortSignal): Promise<HandoverSnapshot>
  complete(id: string, signal: AbortSignal): Promise<HandoverSnapshot>
}
