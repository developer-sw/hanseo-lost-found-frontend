import { campusBuildings } from '../data/campusBuildings'
import { CATEGORY_LABELS } from '../data/categories'
import type { FoundCategory } from '../types/foundItem'
import type { LostReportFields, LostReportRequest } from '../types/lostReport'
import type { ApiBuilding, ApiCategory, ApiLostItemRequest } from '../types/studentApi'
import { toApiDateTime } from './apiDateTime'
import { parseKoreanDateTimeInput } from './reportDateTime'

export { formatKoreanDateTimeInput } from './reportDateTime'

export const LOCATION_DETAIL_MAX_LENGTH = 100
export const LOST_ITEM_NAME_MAX_LENGTH = 100
export const LOST_ITEM_DESCRIPTION_MAX_LENGTH = 1000

export interface LostReportCatalog {
  categories: readonly ApiCategory[]
  buildings: readonly ApiBuilding[]
}

export type LostReportErrors = Partial<Record<keyof LostReportFields, string>>

type LostReportValidationResult<T> =
  | { status: 'invalid'; errors: LostReportErrors }
  | { status: 'valid'; request: T }

function isFoundCategory(categoryId: string): categoryId is FoundCategory {
  return Object.hasOwn(CATEGORY_LABELS, categoryId)
}

function validateFields(fields: LostReportFields, now: Date, categoryId: unknown, buildingId: unknown, apiMode: boolean) {
  const errors: LostReportErrors = {}
  const itemName = fields.itemName.trim()
  const locationDetail = fields.locationDetail.trim()
  const description = fields.description.trim()
  const lostTimestamp = parseKoreanDateTimeInput(fields.lostAt)

  if (!itemName) errors.itemName = '물품명을 입력해 주세요.'
  else if (apiMode && itemName.length > LOST_ITEM_NAME_MAX_LENGTH) {
    errors.itemName = `물품명은 ${LOST_ITEM_NAME_MAX_LENGTH}자 이내로 입력해 주세요.`
  }
  if (!categoryId) errors.categoryId = '카테고리를 선택해 주세요.'

  if (!fields.lostAt) {
    errors.lostAt = '분실 일시를 입력해 주세요.'
  } else if (lostTimestamp === undefined) {
    errors.lostAt = '분실 날짜와 시간을 올바르게 입력해 주세요.'
  } else if (lostTimestamp > now.getTime()) {
    errors.lostAt = '분실 일시는 현재보다 나중일 수 없습니다.'
  }

  if (!buildingId) errors.buildingId = '분실 장소의 건물을 선택해 주세요.'

  const locationLength = apiMode ? locationDetail.length : [...fields.locationDetail].length
  if (locationLength > LOCATION_DETAIL_MAX_LENGTH) {
    errors.locationDetail = `세부 위치는 ${LOCATION_DETAIL_MAX_LENGTH}자 이내로 입력해 주세요.`
  }
  if (apiMode && description.length > LOST_ITEM_DESCRIPTION_MAX_LENGTH) {
    errors.description = `물품 설명은 ${LOST_ITEM_DESCRIPTION_MAX_LENGTH}자 이내로 입력해 주세요.`
  }

  return {
    errors,
    lostTimestamp,
    values: { itemName, locationDetail: locationDetail || undefined, description: description || undefined },
  }
}

export function validateLostReport(fields: LostReportFields, now = new Date()): LostReportValidationResult<LostReportRequest> {
  const categoryId = isFoundCategory(fields.categoryId) ? fields.categoryId : undefined
  const buildingId = campusBuildings.find(({ id }) => id === fields.buildingId)?.id
  const { errors, lostTimestamp, values } = validateFields(fields, now, categoryId, buildingId, false)
  if (!categoryId || !buildingId || lostTimestamp === undefined || Object.keys(errors).length) return { status: 'invalid', errors }
  return { status: 'valid', request: { ...values, categoryId, buildingId, lostAt: new Date(lostTimestamp).toISOString() } }
}

export function validateApiLostReport(fields: LostReportFields, catalog: LostReportCatalog, now = new Date()): LostReportValidationResult<ApiLostItemRequest> {
  const categoryId = catalog.categories.find((entry) => String(entry.categoryId) === fields.categoryId)?.categoryId
  const buildingId = catalog.buildings.find((entry) => String(entry.buildingId) === fields.buildingId)?.buildingId
  const { errors, values } = validateFields(fields, now, categoryId, buildingId, true)
  if (!categoryId || !buildingId || Object.keys(errors).length) return { status: 'invalid', errors }
  return { status: 'valid', request: { ...values, categoryId, buildingId, lostAt: toApiDateTime(fields.lostAt) } }
}
