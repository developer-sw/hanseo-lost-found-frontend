import type { AdminDashboardSummary } from '../types/adminDashboard'
import { apiRequest } from './apiClient'

export const adminDashboardApi = {
  getSummary(signal?: AbortSignal) {
    return apiRequest<AdminDashboardSummary>('/api/admin/summary', { signal })
  },
}
