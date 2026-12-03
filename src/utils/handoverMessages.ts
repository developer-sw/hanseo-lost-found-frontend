import { ApiError } from '../services/apiClient'
import type { HandoverActionError, HandoverFailure } from '../types/handover'

export function handoverFailure(error: unknown): HandoverFailure {
  if (!(error instanceof ApiError)) return { status: 'error' }
  const { kind, code } = error
  if (kind === 'session-expired') return { status: 'expired', code }
  if (kind === 'sign-in-required' || kind === 'forbidden' || kind === 'not-found' || kind === 'conflict' || kind === 'network-error') {
    return { status: kind, code }
  }
  return { status: 'error', code }
}

const serverMessages: Readonly<Record<string, string>> = {
  HANDOVER_ALREADY_READY: '이미 이동 가능 상태입니다. 남은 시간을 확인해 주세요.',
  HANDOVER_PLACE_SET: '이미 전달 장소가 정해졌습니다. 최신 장소를 확인해 주세요.',
  HANDOVER_DONE: '이미 수령이 완료되었습니다.',
  HANDOVER_NOT_PARTY: '해당 습득자와 확정된 주인만 이용할 수 있습니다.',
  LOCATION_REQUIRED: '유효한 위치가 필요합니다. 건물 선택 시 서버의 시연 모드와 선택한 건물을 확인해 주세요.',
  VALIDATION_FAILED: '요청값을 확인해 주세요.',
}

export function handoverErrorMessage(error: HandoverActionError) {
  return ('code' in error && error.code && serverMessages[error.code]) || handoverActionMessages[error.status]
}

export const handoverActionMessages: Record<HandoverActionError['status'], string> = {
  unavailable: '전달 진행 API 연결이 필요합니다.',
  'sign-in-required': '학생 계정 로그인이 필요합니다.',
  expired: '로그인 시간이 만료되었습니다. 다시 로그인해 주세요.',
  forbidden: '이 전달 건을 처리할 권한이 없습니다.',
  'not-found': '선택한 전달 건 또는 건물 정보를 찾을 수 없습니다.',
  conflict: '이미 처리되었거나 전달 상태가 변경되었습니다. 최신 상태를 확인해 주세요.',
  'network-error': '네트워크에 연결하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도해 주세요.',
  error: '전달 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  unsupported: '이 브라우저는 위치 정보 기능을 지원하지 않습니다.',
  'insecure-context': '위치 확인은 HTTPS 또는 localhost 환경에서만 가능합니다.',
  'permission-denied': '위치 권한이 거부되었습니다. 브라우저의 위치 권한을 확인해 주세요.',
  timeout: '위치를 확인하는 시간이 초과되었습니다. 다시 시도해 주세요.',
  'position-unavailable': '현재 위치를 확인할 수 없습니다. 기기의 위치 설정을 확인해 주세요.',
  aborted: '위치 확인이 취소되었습니다.',
}
