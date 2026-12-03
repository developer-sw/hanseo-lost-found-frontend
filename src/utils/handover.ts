import type { HandoverRecord, HandoverRole, HandoverSnapshot } from '../types/handover'

export const HANDOVER_READY_DURATION_MS = 30 * 60 * 1000
export const HANDOVER_POLL_INTERVAL_MS = 5000

export function getHandoverReadyUntil(record: HandoverRecord, role: HandoverRole) {
  return role === 'finder' ? record.finderReadyUntil : record.ownerReadyUntil
}

export function getHandoverReadiness(readyUntil: string | null, nowMs: number, ready?: boolean) {
  const expiration = readyUntil ? Date.parse(readyUntil) : Number.NaN
  if (!Number.isFinite(expiration)) return { status: 'waiting', remainingSeconds: 0 } as const

  const remainingSeconds = Math.ceil((expiration - nowMs) / 1000)
  if (ready === false && remainingSeconds > 0) return { status: 'waiting', remainingSeconds: 0 } as const
  return remainingSeconds > 0
    ? { status: 'ready', remainingSeconds } as const
    : { status: 'expired', remainingSeconds: 0 } as const
}

export function getHandoverActions({ handover, role }: HandoverSnapshot, nowMs: number) {
  const ongoing = (role === 'finder' || role === 'owner') && handover.item.status === 'AWAITING_PICKUP'
    && handover.claimStatus === 'APPROVED' && (handover.status === 'WAITING' || handover.status === 'PLACE_SET')

  const myFlag = role === 'finder' ? handover.finderReady : handover.ownerReady
  const isReady = getHandoverReadiness(getHandoverReadyUntil(handover, role), nowMs, myFlag).status === 'ready'

  return {
    ready: ongoing && handover.status === 'WAITING' && !isReady,
    reset: ongoing && (handover.status === 'PLACE_SET' || isReady),
    complete: ongoing && role === 'owner',
  }
}
