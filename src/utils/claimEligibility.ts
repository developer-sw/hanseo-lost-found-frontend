import type { AuthRole } from '../types/auth'
import type { ApiFoundItemDetail } from '../types/studentApi'

type ClaimFacts = Pick<ApiFoundItemDetail, 'isMine' | 'myClaimStatus' | 'status' | 'claimEligibility'>

export function claimBlockReason(role: AuthRole | undefined, item: ClaimFacts) {
  if (!role) return 'sign-in-required'
  if (role === 'admin') return 'student-only'
  if (item.isMine) return 'own-item'
  if (item.myClaimStatus === 'REJECTED') return 'rejected'
  if (item.myClaimStatus === 'CANCELLED') return 'cancelled'
  if (item.myClaimStatus !== null) return 'already-requested'
  if (item.status === 'AWAITING_PICKUP') return 'awaiting-pickup'
  if (item.status === 'CLAIMED') return 'claimed'
  if (item.status !== 'STORED' && item.status !== 'CLAIM_REQUESTED') return 'unknown'
  return item.claimEligibility === 'allowed' ? undefined : item.claimEligibility ?? 'unknown'
}
