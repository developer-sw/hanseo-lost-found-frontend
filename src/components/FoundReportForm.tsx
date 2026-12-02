import { useRef, useState, type FormEvent } from 'react'
import { campusBuildings } from '../data/campusBuildings'
import { CATEGORY_LABELS } from '../data/categories'
import type { ReportCatalog } from '../services/catalog'
import { foundReportService, foundReportSubmissionError } from '../services/foundReports'
import type { FoundReportFields } from '../types/foundReport'
import type { ApiFoundItemUpdateRequest } from '../types/studentApi'
import type { FoundReportUpdateRequest, MyActivityMutationResult, MyFoundReport } from '../types/myActivity'
import {
  FOUND_ITEM_DESCRIPTION_MAX_LENGTH, FOUND_ITEM_NAME_MAX_LENGTH, LOCATION_DETAIL_MAX_LENGTH,
  validateApiFoundReport, validateApiFoundReportUpdate, validateFoundReport, type FoundReportErrors,
} from '../utils/foundReportValidation'
import { getMyActivityMutationFeedback, toActivityMutationFailure } from '../utils/myActivityFeedback'
import { formatKoreanDateTimeInput } from '../utils/reportDateTime'
import { FoundPhotoField, type FoundPhotoSelection } from './FoundPhotoField'
import { KoreanDateTime } from './KoreanDateTime'
import { ReportActions } from './ReportActions'
import { ReportField } from './ReportField'

interface FoundReportFormProps {
  apiEdit?: {
    initial: Pick<MyFoundReport, 'name' | 'foundAt' | 'locationDetail' | 'description' | 'image'> & { categoryId: number; buildingId: number }
    catalog: ReportCatalog
    onSave: (request: ApiFoundItemUpdateRequest) => Promise<unknown>
    returnHref: string
  }
  registration?: { catalog: ReportCatalog; onCreated: (id: number) => void }
  edit?: {
    initial: MyFoundReport
    onSave: (request: FoundReportUpdateRequest) => Promise<MyActivityMutationResult>
    onSaved?: () => void
    noticeId?: string
    returnHref?: string
  }
}

const fieldOrder: (keyof FoundReportFields)[] = [
  'itemName', 'categoryId', 'foundAt', 'buildingId', 'locationDetail', 'photo', 'description',
]

export function FoundReportForm({ edit, registration, apiEdit }: FoundReportFormProps = {}) {
  const initial = apiEdit?.initial ?? edit?.initial
  const catalog = apiEdit?.catalog ?? registration?.catalog
  const [mustReload, setMustReload] = useState(false)
  const returnHref = apiEdit?.returnHref ?? edit?.returnHref ?? '/my?tab=found'
  const existingPhoto = initial?.image?.trim() || undefined
  const [photo, setPhoto] = useState<FoundPhotoSelection>({ status: 'empty' })
  const [errors, setErrors] = useState<FoundReportErrors>({})
  const [locationDetailLength, setLocationDetailLength] = useState(() => [...(initial?.locationDetail ?? '')].length)
  const [latestDateTime, setLatestDateTime] = useState(() => formatKoreanDateTimeInput(new Date()))
  const [preview, setPreview] = useState<FoundReportUpdateRequest | null>(null)
  const [feedback, setFeedback] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const pending = useRef(false)
  const currentPhoto = useRef(photo)
  const reviewTitleRef = useRef<HTMLHeadingElement>(null)
  const categories = catalog?.categories.map(({ categoryId, name }) => ({ id: String(categoryId), name }))
    ?? Object.entries(CATEGORY_LABELS).map(([id, name]) => ({ id, name }))
  const buildings = catalog?.buildings.map(({ buildingId, name }) => ({ id: String(buildingId), name }))
    ?? campusBuildings

  function clearFieldFeedback(field: keyof FoundReportFields) {
    setErrors((current) => current[field] ? { ...current, [field]: undefined } : current)
    setPreview(null)
    setFeedback('')
  }

  function handlePhotoChange(next: FoundPhotoSelection) {
    currentPhoto.current = next
    setPhoto(next)
    clearFieldFeedback('photo')
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const photo = currentPhoto.current
    if (pending.current || mustReload || photo.status === 'checking') return

    const form = event.currentTarget
    const data = new FormData(form)
    const read = (field: keyof FoundReportFields) => String(data.get(field) ?? '')
    const now = new Date()
    const retainsPhoto = Boolean(existingPhoto) && photo.status === 'empty'
    const fields = {
      itemName: read('itemName'),
      categoryId: read('categoryId'),
      foundAt: read('foundAt'),
      buildingId: read('buildingId'),
      locationDetail: read('locationDetail'),
      description: read('description'),
      photo: photo.status === 'ready' ? photo.file : null,
    }
    const validation = apiEdit
      ? { mode: 'edit' as const, ...validateApiFoundReportUpdate(fields, apiEdit.catalog, now, photo.status === 'empty') }
      : registration ? { mode: 'api' as const, ...validateApiFoundReport(fields, registration.catalog, now) }
      : { mode: 'demo' as const, ...validateFoundReport(fields, now, retainsPhoto) }

    setPreview(null)
    setFeedback('')
    setLatestDateTime(formatKoreanDateTimeInput(now))

    if (validation.status === 'invalid') {
      const nextErrors = { ...validation.errors }
      const dateInput = form.elements.namedItem('foundAt')
      if (dateInput instanceof HTMLInputElement && dateInput.validity.badInput) {
        nextErrors.foundAt = '습득 날짜와 시간을 올바르게 입력해 주세요.'
      }
      if (photo.status === 'invalid') nextErrors.photo = photo.message

      setErrors(nextErrors)
      const firstInvalidField = fieldOrder.find((field) => nextErrors[field])
      const invalidInput = firstInvalidField === 'photo'
        ? form.querySelector('#found-photo-select')
        : firstInvalidField && form.elements.namedItem(firstInvalidField)
      if (invalidInput instanceof HTMLElement) requestAnimationFrame(() => invalidInput.focus())
      return
    }

    setErrors({})
    pending.current = true
    setIsSubmitting(true)
    try {
      if (validation.mode === 'api' && registration) {
        registration.onCreated(await foundReportService.create(validation.request))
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
        ? '데모 수정 미리보기입니다. 변경한 내용과 사진은 서버에 저장되지 않았습니다.'
        : '데모 미리보기입니다. 입력 정보와 사진은 서버에 저장되지 않았습니다.')
      requestAnimationFrame(() => reviewTitleRef.current?.focus())
    } catch (error) {
      const status = apiEdit ? toActivityMutationFailure(error) : undefined
      if (status && status !== 'invalid') {
        setFeedback(getMyActivityMutationFeedback(status))
        setMustReload(true)
      } else if (catalog) {
        const { field, message } = foundReportSubmissionError(error)
        if (field) {
          setErrors({ [field]: message })
          const control = field === 'photo' ? form.querySelector('#found-photo-select') : form.elements.namedItem(field)
          if (control instanceof HTMLElement) requestAnimationFrame(() => control.focus())
        } else setFeedback(message)
      } else setFeedback('신고 수정 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.')
    } finally {
      pending.current = false
      setIsSubmitting(false)
    }
  }

  const reviewDetails = preview && [
    ['물품명', preview.itemName],
    ['카테고리', CATEGORY_LABELS[preview.categoryId]],
    ['습득 일시', <KoreanDateTime key="found-at" value={preview.foundAt} />],
    ['습득 장소', campusBuildings.find(({ id }) => id === preview.buildingId)?.name],
    ['세부 위치', preview.locationDetail],
    ['물품 설명', preview.description],
  ] as const
  const initialTimestamp = initial ? Date.parse(initial.foundAt) : NaN
  const previewReplacement = preview?.photo && photo.status === 'ready' && photo.file === preview.photo ? photo : null
  const previewRetainedPhoto = preview && !preview.photo && photo.status === 'empty' && existingPhoto

  return (
    <form className="report-form" method="post" onSubmit={handleSubmit} noValidate aria-busy={isSubmitting || photo.status === 'checking'} aria-describedby={apiEdit ? 'my-edit-notice' : edit ? edit.noticeId : 'found-report-notice'}>
      <div className="report-fields">
        <ReportField id="found-item-name" label="물품명" error={errors.itemName} hint={catalog ? `최대 ${FOUND_ITEM_NAME_MAX_LENGTH}자` : undefined} className="report-field--wide" required>
          {(control) => <input {...control} name="itemName" type="text" defaultValue={initial?.name} placeholder="예: 에어팟 프로, 검정색 지갑, 학생증" onChange={() => clearFieldFeedback('itemName')} />}
        </ReportField>

        <ReportField id="found-category" label="카테고리" error={errors.categoryId} required>
          {(control) => (
            <select {...control} name="categoryId" defaultValue={apiEdit?.initial.categoryId ?? edit?.initial.category ?? ''} onChange={() => clearFieldFeedback('categoryId')}>
              <option value="">카테고리 선택</option>
              {categories.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
        </ReportField>

        <ReportField id="found-at" label="습득 일시" error={errors.foundAt} hint="한국 시간 기준으로 입력해 주세요." required>
          {(control) => (
            <input
              {...control}
              name="foundAt"
              type="datetime-local"
              defaultValue={Number.isFinite(initialTimestamp) ? formatKoreanDateTimeInput(new Date(initialTimestamp)) : undefined}
              step={60}
              max={latestDateTime}
              onFocus={() => setLatestDateTime(formatKoreanDateTimeInput(new Date()))}
              onChange={() => clearFieldFeedback('foundAt')}
            />
          )}
        </ReportField>

        <ReportField id="found-building" label="습득 장소 (건물)" error={errors.buildingId} hint="건물 외 장소는 ‘기타’를 선택해 주세요." required>
          {(control) => (
            <select {...control} name="buildingId" defaultValue={initial?.buildingId ?? ''} onChange={() => clearFieldFeedback('buildingId')}>
              <option value="">건물 선택</option>
              {buildings.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
        </ReportField>

        <ReportField
          id="found-location-detail"
          label="세부 위치 (선택)"
          hint={`최대 ${LOCATION_DETAIL_MAX_LENGTH}자 · ${locationDetailLength}/${LOCATION_DETAIL_MAX_LENGTH}`}
          error={errors.locationDetail}
        >
          {(control) => (
            <input
              {...control}
              name="locationDetail"
              type="text"
              defaultValue={initial?.locationDetail}
              placeholder="예: 학생회관 1층 입구, 도서관 3층 열람실"
              onChange={(event) => {
                const value = event.currentTarget.value
                setLocationDetailLength(catalog ? value.trim().length : [...value].length)
                clearFieldFeedback('locationDetail')
              }}
            />
          )}
        </ReportField>

        <FoundPhotoField selection={photo} onSelectionChange={handlePhotoChange} error={errors.photo} existingPhoto={existingPhoto} apiMode={Boolean(catalog)} optional={Boolean(apiEdit)} disabled={isSubmitting} />

        <ReportField
          id="found-description"
          label="물품 설명 (선택)"
          hint={catalog
            ? `색상이나 스티커처럼 물건을 구별할 수 있는 특징을 적어 주세요. 최대 ${FOUND_ITEM_DESCRIPTION_MAX_LENGTH}자`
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
              placeholder="예: 흰색 이어폰이며 충전 케이스에 작은 스티커가 붙어 있습니다."
              onChange={() => clearFieldFeedback('description')}
            />
          )}
        </ReportField>
      </div>

      <div role="status" aria-atomic="true">
        {feedback && <p className="report-feedback">{feedback}</p>}
        {mustReload && <a className="secondary-link" href={returnHref}>목록에서 상태 확인</a>}
      </div>

      {reviewDetails && (previewReplacement || previewRetainedPhoto) && (
        <section className="report-review" aria-labelledby="found-report-review-title">
          <h2 id="found-report-review-title" ref={reviewTitleRef} tabIndex={-1}>{edit ? '습득 신고 수정 미리보기' : '습득 등록 내용 미리보기'}</h2>
          <dl className="report-review__details">
            {reviewDetails.map(([label, value]) => value && (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {previewReplacement ? (
            <figure className="found-report-review__photo">
              <img src={previewReplacement.previewUrl} alt="등록 내용에 포함된 습득물 사진" />
              <figcaption title={previewReplacement.file.name}>{previewReplacement.file.name}</figcaption>
            </figure>
          ) : <p>기존 습득물 사진을 유지합니다.</p>}
        </section>
      )}

      <ReportActions
        isSubmitting={isSubmitting || mustReload || photo.status === 'checking'}
        busyLabel={photo.status === 'checking' ? '사진 확인 중…' : mustReload ? '상태 확인 필요' : apiEdit ? '저장 중…' : registration ? '습득물 등록 중…' : undefined}
        cancelHref={edit || apiEdit ? returnHref : undefined}
        submitLabel={apiEdit ? '수정 저장' : edit ? '수정 내용 확인' : registration ? '습득물 등록' : undefined}
      />
    </form>
  )
}
