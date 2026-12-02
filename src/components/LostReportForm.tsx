import { useRef, useState, type FormEvent } from 'react'
import { MATCH_DEMO_PATH } from '../app/matchRoutes'
import { campusBuildings } from '../data/campusBuildings'
import { CATEGORY_LABELS } from '../data/categories'
import { ApiError } from '../services/apiClient'
import { lostItemsApi } from '../services/lostReports'
import type { LostReportFields, LostReportRequest } from '../types/lostReport'
import type { MyActivityMutationResult, MyLostReport } from '../types/myActivity'
import type { ApiCreatedLostItem, ApiLostItemRequest } from '../types/studentApi'
import {
  formatKoreanDateTimeInput,
  LOCATION_DETAIL_MAX_LENGTH,
  LOST_ITEM_DESCRIPTION_MAX_LENGTH,
  LOST_ITEM_NAME_MAX_LENGTH,
  validateApiLostReport,
  validateLostReport,
  type LostReportCatalog,
  type LostReportErrors,
} from '../utils/lostReportValidation'
import { getMyActivityMutationFeedback, toActivityMutationFailure } from '../utils/myActivityFeedback'
import { ReportActions } from './ReportActions'
import { ReportField } from './ReportField'

interface LostReportFormProps {
  apiEdit?: {
    initial: Pick<MyLostReport, 'itemName' | 'lostAt' | 'locationDetail' | 'description'> & { categoryId: number; buildingId: number }
    catalog: LostReportCatalog
    onSave: (request: ApiLostItemRequest) => Promise<unknown>
    returnHref: string
  }
  registration?: { catalog: LostReportCatalog; onCreated: (result: ApiCreatedLostItem) => void }
  edit?: {
    initial: MyLostReport
    onSave: (request: LostReportRequest) => Promise<MyActivityMutationResult>
    onSaved?: () => void
    noticeId?: string
    returnHref?: string
  }
}

const fieldOrder: (keyof LostReportFields)[] = [
  'itemName', 'categoryId', 'lostAt', 'buildingId', 'locationDetail', 'description',
]

const koreanDateTime = new Intl.DateTimeFormat('ko-KR', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Asia/Seoul',
})

export function LostReportForm({ edit, registration, apiEdit }: LostReportFormProps = {}) {
  const initial = apiEdit?.initial ?? edit?.initial
  const catalog = apiEdit?.catalog ?? registration?.catalog
  const [mustReload, setMustReload] = useState(false)
  const returnHref = apiEdit?.returnHref ?? edit?.returnHref ?? '/my?tab=lost'
  const [errors, setErrors] = useState<LostReportErrors>({})
  const [locationDetailLength, setLocationDetailLength] = useState(() => [...(initial?.locationDetail ?? '')].length)
  const [latestDateTime, setLatestDateTime] = useState(() => formatKoreanDateTimeInput(new Date()))
  const [preview, setPreview] = useState<LostReportRequest | null>(null)
  const [feedback, setFeedback] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const pending = useRef(false)
  const reviewTitleRef = useRef<HTMLHeadingElement>(null)
  const categories = catalog?.categories.map(({ categoryId, name }) => ({ id: String(categoryId), name }))
    ?? Object.entries(CATEGORY_LABELS).map(([id, name]) => ({ id, name }))
  const buildings = catalog?.buildings.map(({ buildingId, name }) => ({ id: String(buildingId), name }))
    ?? campusBuildings

  function clearFieldFeedback(field: keyof LostReportFields) {
    setErrors((current) => current[field] ? { ...current, [field]: undefined } : current)
    setPreview(null)
    setFeedback('')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (pending.current || mustReload) return

    const form = event.currentTarget
    const data = new FormData(form)
    const read = (field: keyof LostReportFields) => String(data.get(field) ?? '')
    const now = new Date()
    const fields = {
      itemName: read('itemName'),
      categoryId: read('categoryId'),
      lostAt: read('lostAt'),
      buildingId: read('buildingId'),
      locationDetail: read('locationDetail'),
      description: read('description'),
    }
    const validation = apiEdit
      ? { mode: 'edit' as const, ...validateApiLostReport(fields, apiEdit.catalog, now) }
      : registration ? { mode: 'api' as const, ...validateApiLostReport(fields, registration.catalog, now) }
      : { mode: 'demo' as const, ...validateLostReport(fields, now) }

    setPreview(null)
    setFeedback('')
    setLatestDateTime(formatKoreanDateTimeInput(now))

    if (validation.status === 'invalid') {
      const nextErrors = { ...validation.errors }
      const dateInput = form.elements.namedItem('lostAt')
      if (dateInput instanceof HTMLInputElement && dateInput.validity.badInput) {
        nextErrors.lostAt = '올바른 분실 날짜와 시간을 입력해 주세요.'
      }

      setErrors(nextErrors)
      const firstInvalidField = fieldOrder.find((field) => nextErrors[field])
      const invalidInput = firstInvalidField && form.elements.namedItem(firstInvalidField)
      if (invalidInput instanceof HTMLElement) requestAnimationFrame(() => invalidInput.focus())
      return
    }

    setErrors({})
    pending.current = true
    setIsSubmitting(true)
    try {
      if (validation.mode === 'api' && registration) {
        const result = await lostItemsApi.create(validation.request)
        if (!Number.isSafeInteger(result?.lostItemId) || result.lostItemId < 1) {
          throw new ApiError('invalid-response', '등록 응답의 신고 번호를 확인할 수 없습니다.')
        }
        registration.onCreated(result)
        return
      }
      if (validation.mode === 'edit' && apiEdit) {
        await apiEdit.onSave(validation.request)
        window.location.assign(returnHref)
        return
      }
      if (validation.mode !== 'demo') return
      if (edit) {
        const result = await edit.onSave(validation.request)
        if (result.status === 'success') {
          if (edit.onSaved) edit.onSaved()
          else window.location.assign(returnHref)
          return
        }
        if (result.status !== 'unavailable') {
          setFeedback(getMyActivityMutationFeedback(result.status))
          return
        }
      }

      setPreview(validation.request)
      setFeedback(edit
        ? '데모 수정 미리보기입니다. 변경한 내용은 서버에 저장되지 않았습니다.'
        : '데모 미리보기입니다. 입력한 내용은 서버에 저장되지 않았습니다.')
      requestAnimationFrame(() => reviewTitleRef.current?.focus())
    } catch (error) {
      if (apiEdit && !(error instanceof ApiError && error.status === 400)) {
        const status = toActivityMutationFailure(error)
        setFeedback(getMyActivityMutationFeedback(status))
        setMustReload(true)
      } else if (!catalog) {
        setFeedback(edit ? '신고 수정 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.' : '신고를 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.')
      } else if (error instanceof ApiError && error.code === 'FUTURE_DATE') {
        setErrors({ lostAt: '분실 일시는 현재보다 나중일 수 없습니다.' })
        form.querySelector<HTMLInputElement>('[name="lostAt"]')?.focus()
      } else if (error instanceof ApiError && error.kind === 'bad-request') {
        setFeedback(error.message)
      } else if (error instanceof ApiError && error.kind === 'forbidden') {
        setFeedback('학생 계정으로 분실물을 신고할 수 있습니다.')
      } else {
        setFeedback('등록 결과를 확인하지 못했습니다. 이미 저장됐을 수 있으니 다시 등록하기 전에 신고 여부를 확인해 주세요.')
      }
    } finally {
      pending.current = false
      setIsSubmitting(false)
    }
  }

  const reviewDetails = preview && [
    ['물품명', preview.itemName],
    ['카테고리', CATEGORY_LABELS[preview.categoryId]],
    ['분실 일시', `${koreanDateTime.format(new Date(preview.lostAt))} (한국 시간)`],
    ['분실 장소', campusBuildings.find(({ id }) => id === preview.buildingId)?.name],
    ['세부 위치', preview.locationDetail],
    ['물품 설명', preview.description],
  ]
  const initialTimestamp = initial ? Date.parse(initial.lostAt) : NaN

  return (
    <form className="report-form" method="post" onSubmit={handleSubmit} noValidate aria-busy={isSubmitting} aria-describedby={apiEdit ? 'my-edit-notice' : edit ? edit.noticeId : 'lost-report-notice'}>
      <div className="report-fields">
        <ReportField id="lost-item-name" label="물품명" error={errors.itemName} hint={catalog ? `최대 ${LOST_ITEM_NAME_MAX_LENGTH}자` : undefined} className="report-field--wide" required>
          {(control) => <input {...control} name="itemName" type="text" defaultValue={initial?.itemName} placeholder="예: 에어팟 프로, 검정색 지갑, 학생증" onChange={() => clearFieldFeedback('itemName')} />}
        </ReportField>

        <ReportField id="lost-category" label="카테고리" error={errors.categoryId} required>
          {(control) => (
            <select {...control} name="categoryId" defaultValue={initial?.categoryId ?? ''} onChange={() => clearFieldFeedback('categoryId')}>
              <option value="">카테고리 선택</option>
              {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
        </ReportField>

        <ReportField id="lost-at" label="분실 일시" error={errors.lostAt} hint="한국 시간 기준으로 입력해 주세요." required>
          {(control) => (
            <input
              {...control}
              name="lostAt"
              type="datetime-local"
              defaultValue={Number.isFinite(initialTimestamp) ? formatKoreanDateTimeInput(new Date(initialTimestamp)) : undefined}
              step={60}
              max={latestDateTime}
              onFocus={() => setLatestDateTime(formatKoreanDateTimeInput(new Date()))}
              onChange={() => clearFieldFeedback('lostAt')}
            />
          )}
        </ReportField>

        <ReportField id="lost-building" label="분실 장소 (건물)" error={errors.buildingId} hint="건물 외 장소는 ‘기타’를 선택해 주세요." required>
          {(control) => (
            <select {...control} name="buildingId" defaultValue={initial?.buildingId ?? ''} onChange={() => clearFieldFeedback('buildingId')}>
              <option value="">건물 선택</option>
              {buildings.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
        </ReportField>

        <ReportField
          id="lost-location-detail"
          label="세부 위치 (선택)"
          error={errors.locationDetail}
          hint={`최대 ${LOCATION_DETAIL_MAX_LENGTH}자 · ${locationDetailLength}/${LOCATION_DETAIL_MAX_LENGTH}`}
        >
          {(control) => (
            <input
              {...control}
              name="locationDetail"
              type="text"
              defaultValue={initial?.locationDetail}
              placeholder="예: 2층 강의실 앞, 정문 근처"
              onChange={(event) => {
                const value = event.currentTarget.value
                setLocationDetailLength(catalog ? value.trim().length : [...value].length)
                clearFieldFeedback('locationDetail')
              }}
            />
          )}
        </ReportField>

        <ReportField
          id="lost-description"
          label="물품 설명 (선택)"
          hint={catalog
            ? `색상이나 스티커처럼 물건을 구별할 수 있는 특징을 적어 주세요. 최대 ${LOST_ITEM_DESCRIPTION_MAX_LENGTH}자`
            : '색상이나 스티커처럼 물건을 구별할 수 있는 특징을 적어 주세요.'}
          error={errors.description}
          className="report-field--wide"
        >
          {(control) => (
            <textarea
              {...control}
              name="description"
              defaultValue={initial?.description}
              rows={4}
              placeholder="예: 흰색 에어팟 프로이고 케이스에 작은 스티커가 붙어 있습니다."
              onChange={() => clearFieldFeedback('description')}
            />
          )}
        </ReportField>
      </div>

      <div role="status" aria-atomic="true">
        {feedback && <p className="report-feedback">{feedback}</p>}
        {mustReload && <a className="secondary-link" href={returnHref}>목록에서 상태 확인</a>}
      </div>

      {reviewDetails && (
        <section className="report-review" aria-labelledby="lost-report-review-title">
          <h2 id="lost-report-review-title" ref={reviewTitleRef} tabIndex={-1}>{edit ? '분실 신고 수정 미리보기' : '신고 내용 미리보기'}</h2>
          <dl className="report-review__details">
            {reviewDetails.map(([label, value]) => value && (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {!edit && <a className="secondary-link report-review__demo-link" href={MATCH_DEMO_PATH}>데모 매칭 결과 보기</a>}
        </section>
      )}

      <ReportActions isSubmitting={isSubmitting || mustReload} busyLabel={mustReload ? '상태 확인 필요' : apiEdit ? '저장 중…' : registration ? '신고 등록 중…' : undefined} cancelHref={edit || apiEdit ? returnHref : undefined} submitLabel={apiEdit ? '수정 저장' : edit ? '수정 내용 확인' : undefined} />
    </form>
  )
}
