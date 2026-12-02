import type { ApiNotification, ApiNotificationsMarkedRead, ApiUnreadCount } from '../types/activityApi'
import type { ApiId } from '../types/api'
import { apiRequest } from './apiClient'

export const notificationsApi = {
  list(signal?: AbortSignal) {
    return apiRequest<readonly ApiNotification[]>('/api/me/notifications', { signal })
  },

  getUnreadCount(signal?: AbortSignal) {
    return apiRequest<ApiUnreadCount>('/api/me/notifications/unread-count', { signal })
  },

  markRead(notificationId: ApiId, signal?: AbortSignal) {
    return apiRequest<ApiNotification>(`/api/me/notifications/${notificationId}/read`, { method: 'PATCH', json: {}, signal })
  },

  markAllRead(signal?: AbortSignal) {
    return apiRequest<ApiNotificationsMarkedRead>('/api/me/notifications/read-all', { method: 'PATCH', json: {}, signal })
  },
}
