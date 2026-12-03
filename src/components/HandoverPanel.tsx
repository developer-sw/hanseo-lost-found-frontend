import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react'
import { getHandoverPath } from '../app/handoverRoutes'
import { CATEGORY_LABELS } from '../data/categories'
import type { HandoverAction, HandoverRecord, HandoverSnapshot } from '../types/handover'
import { getHandoverActions, getHandoverReadiness } from '../utils/handover'
import { Hanbi } from './Hanbi'
import { HandoverConfirmDialog } from './HandoverConfirmDialog'
import { HandoverTimeline } from './HandoverTimeline'
import { Icon } from './Icon'
import { KoreanDateTime } from './KoreanDateTime'
import '../styles/handover.css'

interface HandoverPanelProps {
  snapshot: HandoverSnapshot
  clockOffsetMs: number
  backHref: string
  canMutate: boolean
  busy: boolean
  actionError?: string
  recoveryNotice?: string
  demo?: boolean
  embedded?: boolean
  stale?: boolean
  buildingMode?: boolean
  catalogFailed?: boolean
  retryCatalog?: () => void
  buildings?: readonly { id: string; name: string }[]
  controls?: (serverTime: number) => ReactNode
  onReady: (buildingId?: string) => Promise<boolean>
  onReset: () => Promise<boolean>
  onComplete: () => Promise<boolean>
  onExpandedChange?: (expanded: boolean) => void
}

const statusLabels = { WAITING: '이동 대기', PLACE_SET: '장소 확정', DONE: '전달 완료' }
const roleLabels = { finder: '습득자', owner: '확정된 주인' }

function useHandoverClock(handover: HandoverRecord, clockOffsetMs: number, expanded: boolean) {
  const [clientNow, setClientNow] = useState(() => performance.now())
  const { status, finderReadyUntil, ownerReadyUntil } = handover

  useEffect(() => {
    if (status === 'DONE') return

    let timer: number | undefined
    const deadlines = [Date.parse(finderReadyUntil ?? ''), Date.parse(ownerReadyUntil ?? '')]

    function tick() {
      window.clearTimeout(timer)
      const now = performance.now()
      setClientNow(now)
      if (document.hidden) return

      const delays = deadlines.map((deadline) => deadline - now - clockOffsetMs).filter((delay) => delay > 0)
      if (delays.length) timer = window.setTimeout(tick, Math.min(expanded ? 1000 : Infinity, ...delays))
    }

    tick()
    document.addEventListener('visibilitychange', tick)
    return () => {
      window.clearTimeout(timer)
      document.removeEventListener('visibilitychange', tick)
    }
  }, [expanded, status, finderReadyUntil, ownerReadyUntil, clockOffsetMs])

  return clientNow + clockOffsetMs
}

function HandoverItemPhoto({ item }: { item: HandoverRecord['item'] }) {
  const [failedSource, setFailedSource] = useState('')
  const source = item.image.trim()

  return (
    <div className="handover-panel__photo">
      {source && source !== failedSource
        ? <img src={source} alt={`${item.name} 대표 사진`} onError={() => setFailedSource(source)} />
        : <span role="img" aria-label="대표 사진 없음"><Icon name="box" size={30} /></span>}
    </div>
  )
}

function ReadinessCard({ role, mine, readyUntil, ready, now }: {
  role: HandoverSnapshot['role']
  ready?: boolean
  mine: boolean
  readyUntil: string | null
  now: number
}) {
  const { status, remainingSeconds } = getHandoverReadiness(readyUntil, now, ready)
  const available = status === 'ready'
  const minutes = Math.floor(remainingSeconds / 60)
  const seconds = remainingSeconds % 60

  return (
    <div className="handover-party" data-available={available}>
      <h3 className="handover-party__heading">{mine ? '내 상태' : '상대방 상태'} <span className="handover-party__label">{roleLabels[role]}</span></h3>
      <p className="handover-party__status" role="status"><Icon name={available ? 'circle-check' : 'clock'} size={19} />{available ? '이동 가능' : '대기 중'}</p>
      {available && <p className="handover-party__timer" role="timer" aria-label="이동 가능 남은 시간">{minutes}분 {seconds}초 남음</p>}
      {status === 'expired' && <p>이동 가능 시간이 만료되었습니다.</p>}
      {status === 'waiting' && <p>아직 이동 가능 상태가 아닙니다.</p>}
    </div>
  )
}

function HandoverPlace({ handover }: { handover: HandoverRecord }) {
  const { building, placeSetAt } = handover

  return (
    <section className="handover-panel__place" aria-label="추천 전달 장소">
      <h2>{building ? '만날 장소가 정해졌어요!' : '전달 장소'}</h2>
      {building ? (
        <>
          <p className="handover-panel__place-name"><Icon name="map-pin-house" size={27} /><strong>{building.name}</strong></p>
          <p>두 분 모두 {building.name}에서 만나 물품을 전달해 주세요.</p>
          {building.method === 'WALK_GRAPH' && <dl className="handover-panel__walk-times">
            {building.myWalkMinutes != null && <div><dt>내 예상 도보 시간</dt><dd>약 {building.myWalkMinutes}분</dd></div>}
            {building.otherWalkMinutes != null && <div><dt>상대방 예상 도보 시간</dt><dd>약 {building.otherWalkMinutes}분</dd></div>}
          </dl>}
          {building.method === 'STRAIGHT_LINE' && <p>두 사람의 위치에서 직선거리를 기준으로 추천한 장소입니다.</p>}
        </>
      ) : <p>추천 건물 정보가 아직 없습니다. 잠시 후 다시 확인해 주세요.</p>}
      {placeSetAt && <p className="handover-panel__note">장소 확정 <KoreanDateTime value={placeSetAt} /></p>}
    </section>
  )
}

function HandoverCompletion({ handover, demo }: { handover: HandoverRecord; demo: boolean }) {
  const { building, completedAt } = handover

  return (
    <section className="handover-panel__complete" aria-label="수령완료 정보">
      <div>
        <h2>물품 수령이 완료되었습니다!</h2>
        {demo && <p className="handover-panel__note">시연 화면의 수령완료 결과입니다.</p>}
        <dl>
          <div><dt>물품</dt><dd>{handover.item.name}</dd></div>
          <div><dt>전달 장소</dt><dd>{building?.name ?? (handover.placeSetAt ? '추천 건물 정보 없음' : '장소 확정 기록 없음')}</dd></div>
          <div><dt>수령완료 일시</dt><dd>{completedAt ? <KoreanDateTime value={completedAt} /> : '일시 정보 없음'}</dd></div>
        </dl>
      </div>
      <Hanbi className="handover-panel__mascot" alt="" compact />
    </section>
  )
}

export function HandoverPanel({
  snapshot, clockOffsetMs, backHref, canMutate, busy, actionError, recoveryNotice, demo = false, buildings, controls,
  embedded = false, stale = false, buildingMode = demo, catalogFailed, retryCatalog,
  onReady, onReset, onComplete, onExpandedChange,
}: HandoverPanelProps) {
  const titleId = useId()
  const contentId = useId()
  const heading = useRef<HTMLHeadingElement>(null)
  const readyTrigger = useRef<HTMLButtonElement>(null)
  const dialogTrigger = useRef<HTMLButtonElement | null>(null)
  const [expanded, setExpanded] = useState(!embedded)
  const [intent, setIntent] = useState<{ action: HandoverAction; waitingReset: boolean }>()
  const confirmation = intent?.action
  const [selectedBuilding, setSelectedBuilding] = useState('')
  const validBuilding = buildings?.some(building => building.id === selectedBuilding)
  const Heading = embedded ? 'h3' : 'h1'
  const { handover, role } = snapshot
  const { item, status, finderReadyUntil, ownerReadyUntil } = handover
  const now = useHandoverClock(handover, clockOffsetMs, expanded)
  const actions = getHandoverActions(snapshot, now)
  const isOwner = role === 'owner'
  const isDone = status === 'DONE'
  const isWaiting = status === 'WAITING'
  const myReadyUntil = isOwner ? ownerReadyUntil : finderReadyUntil
  const partnerReadyUntil = isOwner ? finderReadyUntil : ownerReadyUntil
  const myFlag = isOwner ? handover.ownerReady : handover.finderReady
  const partnerFlag = isOwner ? handover.finderReady : handover.ownerReady
  const partnerStatus = getHandoverReadiness(partnerReadyUntil, now, partnerFlag).status
  const bothAvailable = getHandoverReadiness(myReadyUntil, now, myFlag).status === 'ready' && partnerStatus === 'ready'

  useEffect(() => {
    if (isDone && intent) heading.current?.focus({ preventScroll: true })
  }, [isDone, intent])

  function openConfirmation(action: HandoverAction, trigger: HTMLButtonElement | null) {
    dialogTrigger.current = trigger
    setIntent({ action, waitingReset: action === 'reset' && isWaiting })
  }

  function closeConfirmation() {
    setIntent(undefined)
    const trigger = dialogTrigger.current
    dialogTrigger.current = null
    requestAnimationFrame(() => {
      if (trigger?.isConnected && !trigger.disabled) trigger.focus({ preventScroll: true })
      else (heading.current ?? document.getElementById('handover-completion-link'))?.focus({ preventScroll: true })
    })
  }

  function submitReadiness(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!actions.ready || !canMutate || busy) return
    if (!buildingMode) {
      openConfirmation('ready', readyTrigger.current)
      return
    }

    const buildingId = new FormData(event.currentTarget).get('buildingId')
    if (typeof buildingId === 'string' && buildings?.some(({ id }) => id === buildingId)) void onReady(buildingId)
  }

  return (
    <section className="handover-panel" aria-labelledby={titleId} data-status={status}>
      <header className="handover-panel__heading">
        <div>
          <Heading id={titleId} ref={heading} tabIndex={-1}>{embedded ? item.name : '전달 진행'}</Heading>
          <p className="handover-panel__note">{roleLabels[role]} 화면</p>
          {!expanded && !isDone && <p className="handover-panel__summary" role="status">
            상대방 {partnerStatus === 'ready' ? '이동 가능' : partnerStatus === 'expired' ? '이동 가능 만료' : '대기 중'}
            {handover.building && <> · {handover.building.name}</>}
          </p>}
        </div>
        <span className="handover-panel__badge" data-status={status}><span className="sr-only">전달 상태 </span>{statusLabels[status]}</span>
        <button
          className="secondary-link handover-panel__toggle"
          type="button"
          aria-expanded={expanded}
          aria-controls={contentId}
          onClick={() => {
            setExpanded(!expanded)
            onExpandedChange?.(!expanded)
          }}
        >{expanded ? '접기' : '펼치기'} <Icon name="chevron-down" size={16} /></button>
      </header>

      {stale && <p className="handover-panel__issue" role="status">연결이 지연되어 마지막으로 확인한 상태를 표시합니다. 최신 상태를 다시 확인 중입니다.</p>}
      {controls && <div className="handover-panel__controls">{controls(now)}</div>}

      <div className="handover-panel__content" id={contentId} hidden={!expanded}>
        <div className="handover-panel__item">
          <HandoverItemPhoto item={item} />
          <div className="handover-panel__item-content">
            <h2>{item.name}</h2>
            <div className="handover-panel__badges">
              <span>{item.categoryName ?? (item.category && CATEGORY_LABELS[item.category])}</span>
              <span className="handover-panel__badge" data-status={item.status}><span className="sr-only">습득물 상태 </span>{item.status === 'CLAIMED' ? '수령완료' : '수령대기'}</span>
            </div>
            <p><Icon name="map-pin" size={17} /><span><span className="sr-only">습득 건물 </span>{item.building}</span></p>
          </div>
        </div>

        <section className="handover-panel__progress" aria-label="전달 진행 단계">
          <HandoverTimeline status={status} hasPlace={Boolean(handover.building || handover.placeSetAt)} />
        </section>

        {status === 'PLACE_SET' && <HandoverPlace handover={handover} />}
        {!isDone && (
          <section className="handover-panel__parties" aria-label="이동 가능 상태">
            <h2 className="sr-only">이동 가능 상태</h2>
            <ReadinessCard mine role={role} readyUntil={myReadyUntil} ready={myFlag} now={now} />
            <ReadinessCard mine={false} role={isOwner ? 'finder' : 'owner'} readyUntil={partnerReadyUntil} ready={partnerFlag} now={now} />
          </section>
        )}
        {isDone && <HandoverCompletion handover={handover} demo={demo} />}

        {recoveryNotice && (!confirmation || isDone) && <p className="handover-panel__note" role="status">{recoveryNotice}</p>}
        {actionError && (!confirmation || isDone) && <p className="handover-panel__issue" role="alert">{actionError}</p>}
        {!canMutate && !isDone && <p className="handover-panel__note">최신 전달 상태를 확인한 뒤 진행할 수 있습니다.</p>}
        {isWaiting && bothAvailable && <p className="handover-panel__note" role="status">두 사람 모두 이동 가능하지만 추천 장소가 아직 정해지지 않았습니다. 다시 추천받으려면 내 이동 가능 상태를 해제한 뒤 현재 위치를 다시 등록해 주세요.</p>}

        {!isDone && (
          <div className="handover-panel__actions">
            {isWaiting && (
              <form key={role} className="handover-panel__ready" onSubmit={submitReadiness}>
                {buildingMode && (
                  <label className="handover-panel__picker">
                    {demo ? '현재 위치 (시연용)' : '현재 건물 (서버 시연용)'}
                    <select name="buildingId" value={selectedBuilding} onChange={event => setSelectedBuilding(event.currentTarget.value)} required disabled={!buildings?.length || !canMutate || busy || !actions.ready}>
                      <option value="">건물 선택</option>
                      {buildings?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                    </select>
                  </label>
                )}
                <button type="submit" className="primary-link" ref={readyTrigger} aria-haspopup={buildingMode ? undefined : 'dialog'} disabled={!canMutate || busy || !actions.ready || (buildingMode && !validBuilding)}>
                  <Icon name="map-pin" size={19} /> 지금 이동 가능
                </button>
                {buildingMode && !demo && !buildings?.length && <p className="handover-panel__catalog" role="status">
                  {catalogFailed ? '건물 목록을 불러오지 못했습니다.' : buildings ? '선택할 수 있는 건물이 없습니다.' : '건물 목록을 불러오는 중입니다.'}
                  {(catalogFailed || buildings) && <button type="button" onClick={retryCatalog}>다시 시도</button>}
                </p>}
              </form>
            )}
            {actions.reset && (
              <button type="button" className="secondary-link" aria-haspopup="dialog" disabled={!canMutate || busy} onClick={(event) => openConfirmation('reset', event.currentTarget)}>{isWaiting ? '이동 가능 해제' : '다시 정하기'}</button>
            )}
            {actions.complete && (
              <button type="button" className={isWaiting ? 'secondary-link' : 'primary-link'} aria-haspopup="dialog" disabled={!canMutate || busy} onClick={(event) => openConfirmation('complete', event.currentTarget)}>받았어요</button>
            )}
          </div>
        )}
        {embedded ? <a className="secondary-link" href={getHandoverPath(handover.handoverId)}>전달 상세 보기</a>
          : <a className={isDone ? 'primary-link' : 'back-link'} href={backHref}><Icon name="arrow-left" size={17} /> 마이페이지로 돌아가기</a>}
      </div>

      {confirmation && !isDone && (
        <HandoverConfirmDialog
          key={confirmation}
          action={confirmation}
          demo={demo}
          busy={busy}
          waitingReset={intent.waitingReset}
          allowed={canMutate && actions[confirmation] && (confirmation !== 'reset' || intent.waitingReset === isWaiting)}
          error={actionError}
          notice={recoveryNotice}
          onConfirm={confirmation === 'ready' ? () => onReady() : confirmation === 'reset' ? onReset : onComplete}
          onClose={closeConfirmation}
        />
      )}
    </section>
  )
}
