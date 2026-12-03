import type { FoundItemStatus } from './foundItem'

export interface AdminDashboardSummary {
  counts: Readonly<Record<FoundItemStatus, number>>
  total: number
}

type AdminDashboardFailure = {
  status: 'sign-in-required' | 'expired' | 'forbidden' | 'error' | 'unavailable'
}

export type AdminDashboardSummaryResult =
  | { status: 'ready'; summary: AdminDashboardSummary }
  | AdminDashboardFailure
