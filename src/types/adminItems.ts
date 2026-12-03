import type { AdminDashboardSummary, AdminDashboardSummaryResult } from './adminDashboard'
import type { FoundItemDetail, FoundItemStatus } from './foundItem'

export type AdminItemStatusFilter = 'all' | FoundItemStatus

export interface AdminItemSummary extends Pick<FoundItemDetail, 'id' | 'name' | 'image' | 'status' | 'building' | 'locationDetail' | 'foundAt'> {
  categoryName: string
}

export interface AdminFoundItem extends AdminItemSummary {
  registeredAt: string
  claimCount?: number
}

export interface AdminFoundItemDetail extends AdminFoundItem {
  description?: string
  finder?: { studentId: string; name: string }
}

type AdminItemsFailure = Exclude<AdminDashboardSummaryResult, { status: 'ready' }>

export type AdminItemsResult =
  | { status: 'ready'; items: readonly AdminFoundItem[]; summary: AdminDashboardSummary; pagination?: { page: number; size: number; totalCount: number } }
  | AdminItemsFailure

export type AdminItemDetailResult =
  | { status: 'ready'; item: AdminFoundItemDetail }
  | { status: 'not-found' }
  | AdminItemsFailure
