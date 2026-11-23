import type { AdminDashboardAccessResult, AdminDashboardSummary, AdminDashboardSummaryResult } from '../types/adminDashboard'
import { apiRequest } from './apiClient'

export const adminDashboardService = {
  async getAccess(): Promise<AdminDashboardAccessResult> {
    return { status: 'sign-in-required' }
  },

  async getSummary(): Promise<AdminDashboardSummaryResult> {
    return { status: 'unavailable' }
  },
}

export const adminDashboardApi = {
  getSummary(signal?: AbortSignal) {
    return apiRequest<AdminDashboardSummary>('/api/admin/summary', { signal })
  },
}
