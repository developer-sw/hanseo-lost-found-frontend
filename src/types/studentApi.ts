import type { ApiDateTime, ApiId, ApiPage, ApiRole } from './api'
import type { ClaimRequestStatus } from './claimRequest'
import type { FoundItemClaimEligibility, FoundItemStatus } from './foundItem'
import type { MatchReportSummary } from './match'

export interface ApiStudentSignupRequest {
  studentId: string
  password: string
  name: string
  department: string
  phone: string
}

export interface ApiStudentSignupResult {
  studentId: string
}

export interface ApiLoginRequest {
  role: ApiRole
  loginId: string
  password: string
}

export interface ApiAuthUser {
  role: ApiRole
  loginId: string
  name: string
  department: string | null
}

export interface ApiCategory {
  categoryId: ApiId
  name: string
}

export interface ApiBuilding {
  buildingId: ApiId
  name: string
  demoSelectable: boolean
}

export interface ApiReportIds {
  categoryId: ApiId
  buildingId: ApiId
}

interface ApiReportFields extends ApiReportIds {
  itemName: string
  locationDetail?: string
  description?: string
}

export interface ApiFoundItemUpdateRequest extends ApiReportFields {
  foundAt: ApiDateTime
  image?: File
}

export interface ApiFoundItemCreateRequest extends ApiFoundItemUpdateRequest {
  image: File
}

export interface ApiCreatedFoundItem {
  foundItemId: ApiId
}

export interface ApiFoundItemSearchQuery {
  buildingId?: ApiId
  categoryId?: ApiId
  keyword?: string
  page?: number
  size?: number
}

export interface ApiFoundItemSummary {
  foundItemId: ApiId
  itemName: string
  categoryName: string
  buildingName: string
  locationDetail: string | null
  foundAt: ApiDateTime
  imageUrl: string | null
  status: FoundItemStatus
}

export type ApiFoundItemsPage = ApiPage<ApiFoundItemSummary>

export type ApiClaimEligibility = Exclude<FoundItemClaimEligibility['status'], 'sign-in-required'>

export interface ApiFoundItemDetail extends ApiFoundItemSummary, ApiReportIds {
  description: string | null
  createdAt: ApiDateTime
  isMine: boolean
  myClaimStatus: ClaimRequestStatus | null
  claimEligibility: ApiClaimEligibility
}

export interface ApiLostItemRequest extends ApiReportFields {
  lostAt: ApiDateTime
}

export type ApiLostItemStatus = MatchReportSummary['status']

export interface ApiLostItemDetail extends ApiReportIds {
  lostItemId: ApiId
  itemName: string
  categoryName: string
  lostAt: ApiDateTime
  buildingName: string
  locationDetail: string | null
  description: string | null
  status: ApiLostItemStatus
  createdAt: ApiDateTime
}

export interface ApiMatchReason {
  code: 'CATEGORY' | 'BUILDING' | 'NAME' | 'DESCRIPTION'
  label: string
  points: number
}

export interface ApiMatchCandidate extends ApiFoundItemSummary {
  categoryId: ApiId
  status: Extract<FoundItemStatus, 'STORED' | 'CLAIM_REQUESTED'>
  claimEligibility: Exclude<ApiClaimEligibility, 'closed'>
  score: number
  reasons: readonly ApiMatchReason[]
}

export interface ApiLostItemMatches {
  matches: readonly ApiMatchCandidate[]
}

export interface ApiCreatedLostItem extends ApiLostItemMatches {
  lostItemId: ApiId
}

export interface ApiClaimCreateRequest {
  ownershipEvidence: string
  lostItemId?: ApiId
}

export interface ApiCreatedClaim {
  claimId: ApiId
  status: 'PENDING'
}

export interface ApiCancelledClaim {
  claimId: ApiId
  status: 'CANCELLED'
}
