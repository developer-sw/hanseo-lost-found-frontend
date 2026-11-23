import type { ApiNotification } from '../types/activityApi'
import type { ApiId } from '../types/api'
import { apiRequest } from './apiClient'

export const notificationsApi = {
  list(signal?: AbortSignal) {
    return apiRequest<readonly ApiNotification[]>('/api/me/notifications', { signal })
  },

  getUnreadCount(signal?: AbortSignal) {
    // v1.1 names the endpoint without defining the shape of its data field.
    return apiRequest<unknown>('/api/me/notifications/unread-count', { signal })
  },

  async markRead(notificationId: ApiId, signal?: AbortSignal): Promise<void> {
    await apiRequest<unknown>(`/api/me/notifications/${notificationId}/read`, { method: 'PATCH', json: {}, signal })
  },

  async markAllRead(signal?: AbortSignal): Promise<void> {
    await apiRequest<unknown>('/api/me/notifications/read-all', { method: 'PATCH', json: {}, signal })
  },
}
