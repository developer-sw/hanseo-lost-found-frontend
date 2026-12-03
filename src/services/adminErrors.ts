import { ApiError } from './apiClient'

export function adminResourceId(value: string) {
  const id = Number(value)
  if (!/^[1-9]\d*$/.test(value) || !Number.isSafeInteger(id)) throw new ApiError('not-found', '대상을 찾을 수 없습니다.')
  return id
}

export function adminReadFailure(error: unknown) {
  if (error instanceof ApiError) {
    if (error.kind === 'session-expired') return { status: 'expired' } as const
    if (error.kind === 'sign-in-required' || error.kind === 'forbidden' || error.kind === 'not-found') return { status: error.kind }
  }
  return { status: 'error' } as const
}

export function adminReviewFailure(error: unknown) {
  if (error instanceof ApiError && error.kind === 'conflict') {
    const reason = error.code === 'OWNER_ALREADY_CONFIRMED' ? 'already-confirmed'
      : error.code === 'CLAIM_NOT_PENDING' ? 'already-processed' : 'stale'
    return { status: 'conflict', reason } as const
  }
  return adminReadFailure(error)
}
