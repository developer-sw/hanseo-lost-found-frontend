import { campusBuildings } from '../data/campusBuildings'
import { CATEGORY_LABELS } from '../data/categories'
import type { ReportCatalog } from '../services/catalog'
import type { FoundCategory } from '../types/foundItem'
import type { FoundReportFields, FoundReportRequest } from '../types/foundReport'
import type { FoundReportUpdateRequest } from '../types/myActivity'
import type { ApiFoundItemCreateRequest, ApiFoundItemUpdateRequest } from '../types/studentApi'
import { toApiDateTime } from './apiDateTime'
import { LOCATION_DETAIL_MAX_LENGTH } from './lostReportValidation'
import { parseKoreanDateTimeInput } from './reportDateTime'

export { LOCATION_DETAIL_MAX_LENGTH } from './lostReportValidation'
export const FOUND_ITEM_NAME_MAX_LENGTH = 100
export const FOUND_ITEM_DESCRIPTION_MAX_LENGTH = 1000

export type FoundReportErrors = Partial<Record<keyof FoundReportFields, string>>

type FoundReportValidationResult<Request> =
  | { status: 'invalid'; errors: FoundReportErrors }
  | { status: 'valid'; request: Request }

function isFoundCategory(categoryId: string): categoryId is FoundCategory {
  return Object.hasOwn(CATEGORY_LABELS, categoryId)
}

function validateFields(fields: FoundReportFields, now: Date, hasCategory: boolean, hasBuilding: boolean, retainPhoto: boolean, apiMode: boolean) {
  const errors: FoundReportErrors = {}
  const itemName = fields.itemName.trim()
  const foundTimestamp = parseKoreanDateTimeInput(fields.foundAt)
  const locationDetail = fields.locationDetail.trim()
  const description = fields.description.trim()

  if (!itemName) errors.itemName = '물품명을 입력해 주세요.'
  else if (apiMode && itemName.length > FOUND_ITEM_NAME_MAX_LENGTH) {
    errors.itemName = `물품명은 ${FOUND_ITEM_NAME_MAX_LENGTH}자 이내로 입력해 주세요.`
  }
  if (!hasCategory) errors.categoryId = '카테고리를 선택해 주세요.'

  if (!fields.foundAt) errors.foundAt = '습득 일시를 입력해 주세요.'
  else if (foundTimestamp === undefined) errors.foundAt = '습득 날짜와 시간을 올바르게 입력해 주세요.'
  else if (foundTimestamp > now.getTime()) errors.foundAt = '습득 일시는 현재보다 나중일 수 없습니다.'

  if (!hasBuilding) errors.buildingId = '습득 장소의 건물을 선택해 주세요.'
  if (!fields.photo && !retainPhoto) errors.photo = '습득물 사진을 선택해 주세요.'

  const locationLength = apiMode ? locationDetail.length : [...fields.locationDetail].length
  if (locationLength > LOCATION_DETAIL_MAX_LENGTH) {
    errors.locationDetail = `세부 위치는 ${LOCATION_DETAIL_MAX_LENGTH}자 이내로 입력해 주세요.`
  }
  if (apiMode && description.length > FOUND_ITEM_DESCRIPTION_MAX_LENGTH) {
    errors.description = `물품 설명은 ${FOUND_ITEM_DESCRIPTION_MAX_LENGTH}자 이내로 입력해 주세요.`
  }

  return { errors, foundTimestamp, values: { itemName, locationDetail: locationDetail || undefined, description: description || undefined } }
}

export function validateFoundReport(fields: FoundReportFields, now?: Date): FoundReportValidationResult<FoundReportRequest>
export function validateFoundReport(fields: FoundReportFields, now: Date, retainExistingPhoto: boolean): FoundReportValidationResult<FoundReportUpdateRequest>
export function validateFoundReport(fields: FoundReportFields, now = new Date(), retainExistingPhoto = false): FoundReportValidationResult<FoundReportUpdateRequest> {
  const categoryId = isFoundCategory(fields.categoryId) ? fields.categoryId : undefined
  const buildingId = campusBuildings.find(({ id }) => id === fields.buildingId)?.id
  const { errors, foundTimestamp, values } = validateFields(fields, now, Boolean(categoryId), Boolean(buildingId), retainExistingPhoto, false)
  if (!categoryId || !buildingId || foundTimestamp === undefined || Object.keys(errors).length) return { status: 'invalid', errors }
  return { status: 'valid', request: { ...values, categoryId, buildingId, foundAt: new Date(foundTimestamp).toISOString(), photo: fields.photo ?? undefined } }
}

function validateApiFoundFields(fields: FoundReportFields, catalog: ReportCatalog, now: Date, retainPhoto: boolean): FoundReportValidationResult<ApiFoundItemUpdateRequest> {
  const categoryId = catalog.categories.find((entry) => String(entry.categoryId) === fields.categoryId)?.categoryId
  const buildingId = catalog.buildings.find((entry) => String(entry.buildingId) === fields.buildingId)?.buildingId
  const { errors, values } = validateFields(fields, now, Boolean(categoryId), Boolean(buildingId), retainPhoto, true)
  if (!categoryId || !buildingId || Object.keys(errors).length) return { status: 'invalid', errors }
  return { status: 'valid', request: { ...values, categoryId, buildingId, foundAt: toApiDateTime(fields.foundAt), image: fields.photo ?? undefined } }
}

export function validateApiFoundReport(fields: FoundReportFields, catalog: ReportCatalog, now = new Date()): FoundReportValidationResult<ApiFoundItemCreateRequest> {
  const validation = validateApiFoundFields(fields, catalog, now, false)
  if (validation.status === 'invalid') return validation
  if (!fields.photo) return { status: 'invalid', errors: { photo: '습득물 사진을 선택해 주세요.' } }
  return { status: 'valid', request: { ...validation.request, image: fields.photo } }
}

export function validateApiFoundReportUpdate(fields: FoundReportFields, catalog: ReportCatalog, now: Date, retainPhoto: boolean) {
  return validateApiFoundFields(fields, catalog, now, retainPhoto)
}
