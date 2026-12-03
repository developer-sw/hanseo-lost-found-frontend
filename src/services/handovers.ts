import type { ApiHandover, ApiHandoverReadyRequest } from '../types/activityApi'
import type { ApiId } from '../types/api'
import type { HandoverService } from '../types/handover'
import { toHandoverReadyRequest, toHandoverView } from '../utils/activityApiAdapters'
import { ApiError, apiRequest } from './apiClient'
import { catalogApi } from './catalog'

export const handoversApi = {
  listActive(signal?: AbortSignal) {
    return apiRequest<readonly ApiHandover[]>('/api/me/handovers', { signal })
  },

  getById(handoverId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiHandover>(`/api/handovers/${handoverId}`, { signal })
  },

  setReady(handoverId: ApiId, request: ApiHandoverReadyRequest, signal?: AbortSignal) {
    return apiRequest<ApiHandover>(`/api/handovers/${handoverId}/ready`, { method: 'POST', json: request, signal })
  },

  resetPlace(handoverId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiHandover>(`/api/handovers/${handoverId}/reset`, { method: 'POST', json: {}, signal })
  },

  receive(handoverId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiHandover>(`/api/handovers/${handoverId}/receive`, { method: 'POST', json: {}, signal })
  },
}

function resourceId(id: string) {
  const value = Number(id)
  if (!/^[1-9]\d*$/.test(id) || !Number.isSafeInteger(value)) throw new ApiError('not-found', '전달 정보를 찾을 수 없습니다.')
  return value
}

function snapshot(data: ApiHandover, expectedId?: string) {
  if (!Number.isSafeInteger(data.handoverId) || data.handoverId <= 0
    || (expectedId !== undefined && String(data.handoverId) !== expectedId)
    || typeof data.finderReady !== 'boolean' || typeof data.ownerReady !== 'boolean') {
    throw new ApiError('invalid-response', '전달 응답을 확인할 수 없습니다.')
  }
  const consistent = data.status === 'DONE' ? data.claimStatus === 'COMPLETED' && data.item.status === 'CLAIMED'
    : (data.status === 'WAITING' || data.status === 'PLACE_SET') && data.claimStatus === 'APPROVED' && data.item.status === 'AWAITING_PICKUP'
  if (!consistent) throw new ApiError('invalid-response', '전달 상태를 확인할 수 없습니다.')
  return toHandoverView(data)
}

export const handoverService: HandoverService = {
  async listActive(signal) {
    return (await handoversApi.listActive(signal)).map(data => snapshot(data))
  },
  async getById(id, signal) {
    return snapshot(await handoversApi.getById(resourceId(id), signal), id)
  },
  async setReady(id, input, signal) {
    return snapshot(await handoversApi.setReady(resourceId(id), toHandoverReadyRequest(input), signal), id)
  },
  async resetPlace(id, signal) {
    return snapshot(await handoversApi.resetPlace(resourceId(id), signal), id)
  },
  async complete(id, signal) {
    return snapshot(await handoversApi.receive(resourceId(id), signal), id)
  },
}

export async function readSelectableBuildings(signal: AbortSignal) {
  const buildings = await catalogApi.listBuildings(signal)
  return buildings.filter(building => building.demoSelectable === true)
    .map(building => ({ id: String(building.buildingId), name: building.name }))
}
