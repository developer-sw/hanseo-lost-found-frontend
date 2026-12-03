import { useCallback, useRef, useState } from 'react'
import { getFoundItemNavigation } from '../app/foundItemRoutes'
import { ClaimRequestDialog } from '../components/ClaimRequestDialog'
import { FoundItemPhoto } from '../components/FoundItemPhoto'
import { Icon, type IconName } from '../components/Icon'
import { KoreanDateTime } from '../components/KoreanDateTime'
import { CATEGORY_LABELS } from '../data/categories'
import { demoMyActivity } from '../data/demoMyActivity'
import { useAuth } from '../hooks/useAuth'
import { useHandovers } from '../hooks/useHandover'
import { useReadQuery } from '../hooks/useReadQuery'
import { ApiError } from '../services/apiClient'
import { liveAuth } from '../services/config'
import { foundItemService, readFoundItems } from '../services/foundItems'
import type { AuthRole } from '../types/auth'
import { claimBlockReason } from '../utils/claimEligibility'
import type { FoundItemDetailResult, FoundItemStatus } from '../types/foundItem'
import '../styles/found-item-detail.css'

type DetailNavigation = ReturnType<typeof getFoundItemNavigation>
type ApiDetail = { status: 'ready'; item: Awaited<ReturnType<typeof readFoundItems.detail>>; source: 'api' }
type DetailView = FoundItemDetailResult | ApiDetail | { status: 'loading' | 'invalid-url' }
type ReadyDetail = Extract<DetailView, { status: 'ready' }>

const statuses: Record<FoundItemStatus, { label: string; icon: IconName; custody: string; unavailable?: string }> = {
  STORED: {
    label: '보관중', icon: 'box',
    custody: '해당 물품은 습득자가 보관 중이며, 관리자 확인 후 주인이 확정되면 직접 전달이 진행됩니다.',
  },
  CLAIM_REQUESTED: {
    label: '수령신청', icon: 'clipboard',
    custody: '습득자가 물품을 보관 중입니다. 다른 학생이 이미 신청했더라도 주인이 확정되기 전까지 추가 신청할 수 있습니다.',
  },
  AWAITING_PICKUP: {
    label: '수령대기', icon: 'clock',
    custody: '주인이 확정되어 습득자와 수령자가 직접 전달을 진행합니다.',
    unavailable: '주인이 확정되어 신규 수령 신청이 마감되었습니다.',
  },
  CLAIMED: {
    label: '수령완료', icon: 'circle-check',
    custody: '물품 전달과 수령 확인이 완료되었습니다.',
    unavailable: '수령이 완료된 물품은 신청할 수 없습니다.',
  },
}

const eligibilityMessages = {
  'sign-in-required': '로그인한 학생만 수령을 신청할 수 있습니다.',
  'own-item': '본인이 등록한 습득물에는 수령을 신청할 수 없습니다.',
  'already-requested': '이미 이 습득물에 수령을 신청했습니다.',
  rejected: '이전에 거절된 습득물에는 다시 신청할 수 없습니다.',
  cancelled: '신청을 취소한 뒤에는 같은 물품에 다시 신청할 수 없습니다.',
  closed: '주인이 확정되어 신규 수령 신청이 마감되었습니다.',
  'student-only': '학생 계정만 수령을 신청할 수 있습니다.',
  'awaiting-pickup': '주인이 확정되어 신규 수령 신청이 마감되었습니다.',
  claimed: '수령이 완료된 물품은 신청할 수 없습니다.',
  unknown: '수령 신청 가능 여부를 확인할 수 없습니다.',
}

function getClaimUnavailable(detail: ReadyDetail, navigation: DetailNavigation, role?: AuthRole) {
  const { id, status } = detail.item
  if (detail.source === 'api') {
    const reason = claimBlockReason(role, { ...detail.item, claimEligibility: detail.item.claimEligibility.status })
    return reason ? eligibilityMessages[reason] ?? eligibilityMessages.unknown : undefined
  }
  if (statuses[status].unavailable) return statuses[status].unavailable

  if (navigation.myTab === 'found' && demoMyActivity.foundReports.some((report) => report.id === id)) {
    return eligibilityMessages['own-item']
  }
  if (navigation.myTab === 'claims') {
    const claim = demoMyActivity.claims.find(({ foundItemId }) => foundItemId === id)
    if (claim?.status === 'REJECTED') return eligibilityMessages.rejected
    if (claim?.status === 'CANCELLED') return eligibilityMessages.cancelled
    if (claim?.status === 'PENDING') return eligibilityMessages['already-requested']
  }
}

function StatusBadge({ status }: { status: FoundItemStatus }) {
  return (
    <span className="found-detail__status" data-status={status}>
      <Icon name={statuses[status].icon} size={16} />
      <span className="sr-only">상태 </span>{statuses[status].label}
    </span>
  )
}

function DetailContent({ detail, navigation, role, openClaimOnEntry }: {
  detail: ReadyDetail
  navigation: DetailNavigation
  role?: AuthRole
  openClaimOnEntry: boolean
}) {
  const { item, source } = detail
  const [claimOpen, setClaimOpen] = useState(openClaimOnEntry)
  const claimTrigger = useRef<HTMLButtonElement>(null)
  const unavailable = getClaimUnavailable(detail, navigation, role)

  function closeClaim() {
    setClaimOpen(false)
    claimTrigger.current?.focus()
  }

  return (
    <article className="found-detail__card" aria-labelledby="found-detail-item-name">
      <FoundItemPhoto src={item.image} name={item.name} />

      <div className="found-detail__content">
        <div className="found-detail__item-heading">
          <span className="found-detail__category">{detail.source === 'api' ? detail.item.categoryName : CATEGORY_LABELS[detail.item.category]}</span>
          <div className="found-detail__mobile-status"><StatusBadge status={item.status} /></div>
          <h2 id="found-detail-item-name">{item.name}</h2>
        </div>

        <dl className="found-detail__facts">
          <div>
            <dt><Icon name="map-pin" size={19} />습득 장소</dt>
            <dd>{item.building}{item.locationDetail && <span className="found-detail__location">{item.locationDetail}</span>}</dd>
          </div>
          <div>
            <dt><Icon name="clock" size={19} />습득 일시</dt>
            <dd><KoreanDateTime value={item.foundAt} /></dd>
          </div>
        </dl>

        {item.description && (
          <section className="found-detail__description" aria-labelledby="found-detail-description">
            <h3 id="found-detail-description">물품 설명</h3>
            <p>{item.description}</p>
          </section>
        )}

        <aside className="found-detail__custody" aria-labelledby="found-detail-custody">
          <Icon name="shield-check" size={22} />
          <div>
            <h3 id="found-detail-custody">보관 및 전달 안내</h3>
            <p>{statuses[item.status].custody}</p>
          </div>
        </aside>

        <div className="found-detail__claim">
          <button
            ref={claimTrigger}
            type="button"
            className="primary-link"
            aria-haspopup="dialog"
            aria-describedby={unavailable ? 'found-detail-claim-blocked' : undefined}
            disabled={Boolean(unavailable)}
            onClick={() => setClaimOpen((open) => !open)}
          >
            <Icon name="clipboard" size={19} />수령 신청하기
          </button>
          {unavailable && <p id="found-detail-claim-blocked">{unavailable}</p>}
        </div>

        {claimOpen && !unavailable && (
          <ClaimRequestDialog
            item={detail.item}
            source={source}
            context={navigation.claimContext}
            statusBadge={<StatusBadge status={item.status} />}
            onClose={closeClaim}
            onCreated={({ claimRequestId }) => window.location.assign('/my?' + new URLSearchParams({ tab: 'claims', created: claimRequestId }))}
          />
        )}
      </div>
    </article>
  )
}

type NoticeStatus = Exclude<DetailView['status'], 'ready'>

const detailNotices: Record<NoticeStatus, { title: string; description: string; icon: IconName }> = {
  loading: { title: '습득물 정보를 불러오는 중이에요.', description: '잠시만 기다려 주세요.', icon: 'clock' },
  'invalid-url': { title: '습득물 주소를 확인해 주세요.', description: '습득물 목록에서 보고 싶은 물품을 선택해 주세요.', icon: 'search' },
  'not-found': { title: '습득물을 찾을 수 없어요.', description: '습득물 목록에서 다른 물품을 확인해 보세요.', icon: 'search' },
  error: { title: '습득물 정보를 불러오지 못했어요.', description: '잠시 후 다시 시도해 주세요.', icon: 'info' },
  unavailable: { title: '습득물 조회 API가 아직 연결되지 않았어요.', description: '습득물 목록에서 예시 물품을 확인할 수 있어요.', icon: 'info' },
}

function DetailNotice({ status, onRetry, registered }: { status: NoticeStatus; onRetry: () => void; registered?: boolean }) {
  const loadFailedAfterRegistration = registered && (status === 'error' || status === 'not-found')
  const { title, description, icon } = detailNotices[loadFailedAfterRegistration ? 'error' : status]

  return (
    <section className="found-detail__notice" aria-labelledby="found-detail-notice-title" role={status === 'loading' ? 'status' : undefined}>
      <div className="found-detail__notice-icon"><Icon name={icon} size={26} /></div>
      <h2 id="found-detail-notice-title">{loadFailedAfterRegistration ? '습득물 등록은 완료되었으나 상세 정보를 불러오지 못했습니다.' : title}</h2>
      <p>{description}</p>
      {(status === 'error' || loadFailedAfterRegistration) && <button type="button" className="secondary-link" onClick={onRetry}>다시 시도</button>}
    </section>
  )
}

export function FoundItemDetailPage({ itemId, params, registered }: {
  itemId?: string
  params: URLSearchParams
  registered?: boolean
}) {
  const auth = useAuth()
  const numericId = Number(itemId)
  const validId = Boolean(itemId && (!liveAuth || (/^\d+$/.test(itemId) && Number.isSafeInteger(numericId) && numericId > 0)))
  const navigation = getFoundItemNavigation(params, liveAuth)
  const read = useCallback(async (signal: AbortSignal): Promise<FoundItemDetailResult | ApiDetail> => {
    if (!itemId) return { status: 'not-found' }
    if (!liveAuth) return foundItemService.getById(itemId)
    return { status: 'ready', item: await readFoundItems.detail(numericId, signal), source: 'api' }
  }, [itemId, numericId])
  const { view: handovers } = useHandovers()
  const { result, retry } = useReadQuery(read, validId, undefined, handovers.activityRevision)
  let view: DetailView = { status: 'loading' }
  if (!validId) view = { status: 'invalid-url' }
  else if (result.status === 'ready') view = result.data
  else if (result.status === 'error') {
    view = { status: result.error instanceof ApiError && result.error.status === 404 ? 'not-found' : 'error' }
  }

  return (
    <main className="site-container inner-page found-detail" id="main-content" aria-busy={view.status === 'loading'}>
      <header className="found-detail__header">
        <a className="back-link" href={navigation.backHref}>
          <Icon name="arrow-left" size={18} />{navigation.backLabel}
        </a>
        <div className="found-detail__page-heading">
          <h1>습득물 상세</h1>
          {view.status === 'ready' && <div className="found-detail__desktop-status"><StatusBadge status={view.item.status} /></div>}
        </div>
      </header>

      {registered && (view.status === 'ready' || view.status === 'loading') && (
        <p className="found-detail__demo" role="status">습득물을 등록했습니다.</p>
      )}
      {view.status === 'ready' ? (
        <>
          {view.source === 'demo' && (
            <p className="found-detail__demo"><Icon name="info" size={17} />데모 모드 · 예시 습득물 정보입니다.</p>
          )}
          <DetailContent
            detail={view}
            navigation={navigation}
            role={auth.status === 'authenticated' ? auth.user.role : undefined}
            openClaimOnEntry={liveAuth && navigation.claimContext.source === 'match' && params.get('claim') === '1'}
          />
        </>
      ) : <DetailNotice status={view.status} onRetry={retry} registered={registered} />}
    </main>
  )
}
