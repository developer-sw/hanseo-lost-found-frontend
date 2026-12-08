import { CATEGORY_LABELS } from '../data/categories'
import { resolveApiImageUrl } from '../services/config'
import type { ApiId, ApiPage } from '../types/api'
import type { AuthUser, LoginRequest, StudentRegistrationRequest } from '../types/auth'
import type { ClaimRequest } from '../types/claimRequest'
import type { FoundCategory, FoundItem, FoundItemStatus } from '../types/foundItem'
import type { FoundReportRequest } from '../types/foundReport'
import type { LostReportRequest } from '../types/lostReport'
import type { FoundReportUpdateRequest, MyLostReport } from '../types/myActivity'
import type {
  ApiAuthUser,
  ApiBuilding,
  ApiCategory,
  ApiClaimCreateRequest,
  ApiFoundItemCreateRequest,
  ApiFoundItemDetail,
  ApiFoundItemSummary,
  ApiFoundItemUpdateRequest,
  ApiLoginRequest,
  ApiLostItemDetail,
  ApiLostItemRequest,
  ApiMatchCandidate,
  ApiReportIds,
  ApiStudentSignupRequest,
} from '../types/studentApi'
import { toApiDateTime } from './apiDateTime'
import { formatSignupPhone } from './authValidation'

type ApiAuthUserView = AuthUser & { department: ApiAuthUser['department'] }

export function toApiLoginRequest(request: LoginRequest): ApiLoginRequest {
  const { role, password } = request
  return role === 'student'
    ? { role: 'STUDENT', loginId: request.studentId, password }
    : { role: 'ADMIN', loginId: request.adminId, password }
}

export function toApiStudentSignupRequest(request: StudentRegistrationRequest): ApiStudentSignupRequest {
  const { studentId, password, name, department, phoneNumber } = request
  return { studentId, password, name, department, phone: formatSignupPhone(phoneNumber) }
}

export function toAuthUserView(user: ApiAuthUser): ApiAuthUserView {
  const { role, loginId, name, department } = user
  if (typeof loginId !== 'string' || !loginId.trim() || typeof name !== 'string' || !name.trim()) {
    throw new TypeError('API 사용자 정보를 확인해 주세요.')
  }
  if (role === 'STUDENT') return { role: 'student', studentId: loginId, name, department }
  if (role === 'ADMIN') return { role: 'admin', adminId: loginId, name, department }
  throw new TypeError('API 사용자 역할을 확인해 주세요.')
}

export function toCategoryOption({ categoryId, name }: ApiCategory) {
  return { id: String(categoryId), categoryId, name }
}

export function toBuildingOption({ buildingId, name, demoSelectable }: ApiBuilding) {
  return { id: String(buildingId), buildingId, name, demoSelectable }
}

const categoryEntries = Object.entries(CATEGORY_LABELS) as [FoundCategory, string][]

export function toUiFoundCategory(name: string): FoundCategory | undefined {
  if (name === '가방') return 'bags'
  return categoryEntries.find(([, label]) => label === name)?.[0]
}

function formatPlace(buildingName: string, locationDetail: string | null): string {
  return locationDetail ? `${buildingName} ${locationDetail}` : buildingName
}

export interface ApiFoundItemCardView extends Omit<FoundItem, 'category' | 'registeredAt'> {
  categoryName: string
  placeLabel: string
  status: FoundItemStatus
}

export function toFoundItemCard(item: ApiFoundItemSummary): ApiFoundItemCardView {
  const { foundItemId, itemName, categoryName, buildingName, locationDetail, foundAt, imageUrl, status } = item
  return {
    id: String(foundItemId),
    name: itemName,
    categoryName,
    building: buildingName,
    locationDetail: locationDetail ?? undefined,
    placeLabel: formatPlace(buildingName, locationDetail),
    // Spring returns Korean local time without an offset.
    foundAt: /(?:Z|[+-]\d{2}:\d{2})$/i.test(foundAt) ? foundAt : foundAt + '+09:00',
    image: resolveApiImageUrl(imageUrl),
    status,
  }
}

export function toFoundItemPage(page: ApiPage<ApiFoundItemSummary>): ApiPage<ApiFoundItemCardView> {
  if (!Array.isArray(page?.items) || !Number.isSafeInteger(page.page) || page.page < 0
    || !Number.isSafeInteger(page.size) || page.size < 1
    || !Number.isSafeInteger(page.totalCount) || page.totalCount < 0) {
    throw new TypeError('습득물 목록의 페이지 정보를 확인할 수 없습니다.')
  }
  return { ...page, items: page.items.map(toFoundItemCard) }
}

export function toFoundItemDetailView(item: ApiFoundItemDetail) {
  const { categoryId, buildingId, description, createdAt, isMine, myClaimStatus, claimEligibility } = item
  const canClaim = claimEligibility === 'allowed'
  return {
    ...toFoundItemCard(item), categoryId, buildingId,
    description: description ?? undefined, registeredAt: createdAt, isMine, myClaimStatus,
    claimEligibility: { status: claimEligibility, canClaim },
  }
}

export function toMatchCandidateView(item: ApiMatchCandidate) {
  const { categoryId, score, reasons, claimEligibility } = item
  return {
    ...toFoundItemCard(item), categoryId, score, reasons,
    claimEligibility: { status: claimEligibility, canClaim: claimEligibility === 'allowed' },
  }
}

type ApiLostItemView = Omit<MyLostReport, 'categoryId' | 'buildingId'> & ApiReportIds & {
  categoryName: string
  placeLabel: string
}

export function toLostItemView(item: ApiLostItemDetail): ApiLostItemView {
  const { lostItemId, itemName, categoryId, categoryName, lostAt, buildingId, buildingName, locationDetail, description, status, createdAt } = item
  return {
    id: String(lostItemId), itemName, categoryId, categoryName, buildingId, buildingName, status,
    locationDetail: locationDetail ?? undefined,
    placeLabel: formatPlace(buildingName, locationDetail),
    lostAt: toApiDateTime(lostAt),
    description: description ?? undefined,
    registeredAt: createdAt,
  }
}

export function toApiLostItemRequest(request: LostReportRequest, { categoryId, buildingId }: ApiReportIds): ApiLostItemRequest {
  const { itemName, lostAt, locationDetail, description } = request
  return { categoryId, buildingId, itemName, lostAt: toApiDateTime(lostAt), locationDetail, description }
}

export function toApiFoundItemUpdateRequest(request: FoundReportUpdateRequest, { categoryId, buildingId }: ApiReportIds): ApiFoundItemUpdateRequest {
  const { itemName, foundAt, locationDetail, description, photo } = request
  return { categoryId, buildingId, itemName, foundAt: toApiDateTime(foundAt), locationDetail, description, image: photo }
}

export function toApiFoundItemCreateRequest(request: FoundReportRequest, ids: ApiReportIds): ApiFoundItemCreateRequest {
  return { ...toApiFoundItemUpdateRequest(request, ids), image: request.photo }
}

export function toFoundItemFormData(request: ApiFoundItemUpdateRequest): FormData {
  const { itemName, categoryId, buildingId, foundAt, locationDetail, description, image } = request
  const form = new FormData()
  form.set('itemName', itemName)
  form.set('categoryId', String(categoryId))
  form.set('buildingId', String(buildingId))
  form.set('foundAt', toApiDateTime(foundAt))
  if (locationDetail !== undefined) form.set('locationDetail', locationDetail)
  if (description !== undefined) form.set('description', description)
  if (image !== undefined) form.set('image', image)
  return form
}

export function toApiClaimCreateRequest(ownershipProof: ClaimRequest['ownershipProof'], lostItemId: ApiId | null): ApiClaimCreateRequest {
  return lostItemId === null
    ? { ownershipEvidence: ownershipProof }
    : { ownershipEvidence: ownershipProof, lostItemId }
}
