import { ApiError } from '../services/apiClient'
import type { MyActivityMutationResult } from '../types/myActivity'

const mutationFeedback: Record<Exclude<MyActivityMutationResult['status'], 'success'>, string> = {
  unavailable: '서버에 연결되지 않아 변경사항이 반영되지 않았습니다.',
  'sign-in-required': '변경하려면 학생 계정으로 로그인해 주세요.',
  forbidden: '본인의 신고와 신청만 변경할 수 있습니다.',
  'not-found': '변경할 신고 또는 신청을 찾을 수 없습니다.',
  conflict: '상태가 이미 변경되었습니다. 목록을 다시 열어 현재 상태를 확인해 주세요.',
  'has-claim-requests': '수령 신청이 걸린 습득 신고는 삭제할 수 없습니다.',
  'lost-has-claim': '진행 중인 수령 신청이 연결된 분실 신고는 삭제할 수 없습니다.',
  'lost-closed': '종료된 분실 신고는 수정하거나 삭제할 수 없습니다.',
  'item-locked': '보관 중인 습득물만 수정하거나 삭제할 수 있습니다.',
  'not-pending': '대기 중인 수령 신청만 취소할 수 있습니다.',
  invalid: '입력값을 확인해 주세요.',
  'unknown-result': '변경 결과를 확인하지 못했습니다. 목록을 다시 불러와 반영 여부를 확인해 주세요.',
  error: '요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
}

export function getMyActivityMutationFeedback(status: Exclude<MyActivityMutationResult['status'], 'success'>) {
  return mutationFeedback[status]
}

export function toActivityMutationFailure(error: unknown): Exclude<MyActivityMutationResult['status'], 'success'> {
  if (!(error instanceof ApiError)) return 'unknown-result'
  switch (error.code) {
    case 'LOST_ITEM_HAS_CLAIM': return 'lost-has-claim'
    case 'LOST_ITEM_CLOSED': return 'lost-closed'
    case 'ITEM_LOCKED': return 'item-locked'
    case 'CLAIM_NOT_PENDING': return 'not-pending'
  }
  if (error.status === 401) return 'sign-in-required'
  if (error.status === 403) return 'forbidden'
  if (error.status === 404) return 'not-found'
  if (error.status === 409) return 'conflict'
  if (error.status === 400) return 'invalid'
  return 'unknown-result'
}
