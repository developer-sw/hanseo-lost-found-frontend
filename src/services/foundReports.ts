import type { ApiFoundItemCreateRequest } from '../types/studentApi'
import { API_FOUND_PHOTO_FORMAT_ERROR } from '../utils/foundPhotoValidation'
import { ApiError } from './apiClient'
import { foundItemsApi } from './foundItems'

export const foundReportService = {
  async create(request: ApiFoundItemCreateRequest) {
    const result = await foundItemsApi.create(request)
    if (!Number.isSafeInteger(result?.foundItemId) || result.foundItemId < 1) {
      throw new ApiError('invalid-response', '등록 응답의 습득물 번호를 확인할 수 없습니다.')
    }
    return result.foundItemId
  },
}

export function foundReportSubmissionError(error: unknown): { field?: 'photo' | 'foundAt'; message: string } {
  if (error instanceof ApiError) {
    if (error.status === 413) return { field: 'photo', message: '파일 또는 요청 크기가 너무 큽니다. 5MB 이하 사진을 선택해 주세요.' }
    if (error.code === 'IMAGE_REQUIRED') return { field: 'photo', message: '습득물 사진을 선택해 주세요.' }
    if (error.code === 'IMAGE_INVALID') return { field: 'photo', message: API_FOUND_PHOTO_FORMAT_ERROR + ' 사진 용량과 파일 상태도 확인해 주세요.' }
    if (error.code === 'FUTURE_DATE') return { field: 'foundAt', message: '습득 일시는 현재보다 나중일 수 없습니다.' }
    if (error.kind === 'bad-request') return { message: '입력값을 확인해 주세요. ' + error.message }
    if (error.kind === 'forbidden') return { message: '학생 계정으로 습득물을 등록할 수 있습니다.' }
    if (error.kind === 'sign-in-required' || error.kind === 'session-expired') return { message: '다시 로그인해 주세요.' }
    if (error.kind === 'html-response') return { message: '백엔드 연결을 확인해 주세요. 등록 응답을 받지 못했으므로 재등록 전에 저장 여부를 확인해 주세요.' }
  }
  return { message: '등록 결과를 확인하지 못했습니다. 이미 저장됐을 수 있으니 다시 등록하기 전에 등록 여부를 확인해 주세요.' }
}
