import { useCallback, useState } from 'react'
import { getMatchDemoScenario, MATCH_DEMO_PATH } from '../app/matchRoutes'
import { Hanbi } from '../components/Hanbi'
import { Icon } from '../components/Icon'
import { MatchCandidateCard } from '../components/MatchCandidateCard'
import { MatchReportSummary } from '../components/MatchReportSummary'
import { MatchStateNotice } from '../components/MatchStateNotice'
import { getDemoMatchState, MATCH_DEMO_SCENARIOS, type MatchDemoScenario } from '../data/demoMatches'
import { DEMO_MATCH_LOST_REPORT_ID, demoMyActivity } from '../data/demoMyActivity'
import { useHandovers } from '../hooks/useHandover'
import { useReadQuery } from '../hooks/useReadQuery'
import { ApiError } from '../services/apiClient'
import { liveAuth } from '../services/config'
import { lostItemsApi } from '../services/lostReports'
import { matchesApi, toMatchCandidates } from '../services/matches'
import type { MatchResultContent, MatchViewState } from '../types/match'
import type { ApiCreatedLostItem } from '../types/studentApi'
import { toLostItemView } from '../utils/studentApiAdapters'
import '../styles/match.css'

function DemoControls({ scenario, example }: { scenario: MatchDemoScenario; example: string | null }) {
  return (
    <div className="match-demo">
      <p><Icon name="info" size={19} /><span><strong>데모 모드</strong> · 예시 분실 신고와 샘플 점수를 표시합니다. 실제 신고나 수령 신청과 연결되지 않습니다.</span></p>
      {(!example || example === DEMO_MATCH_LOST_REPORT_ID) && (
        <form className="match-demo__controls" action={MATCH_DEMO_PATH} method="get">
          {example && <input type="hidden" name="example" value={example} />}
          <label htmlFor="match-demo-scenario">데모 상태</label>
          <select id="match-demo-scenario" name="scenario" defaultValue={scenario}>
            {Object.entries(MATCH_DEMO_SCENARIOS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
          <button className="secondary-link" type="submit">보기</button>
        </form>
      )}
    </div>
  )
}

function MatchResultsPage({ state, reportId, demoScenario, demoExample = null, onRetry, onRefresh, verifiedReport, registered }: {
  state: MatchViewState
  reportId?: string
  demoScenario?: MatchDemoScenario
  demoExample?: string | null
  onRetry?: () => void
  onRefresh?: () => void
  verifiedReport?: MatchResultContent['report']
  registered?: boolean
}) {
  const result = state.status === 'ready' ? state.result : undefined
  const report = result?.report ?? verifiedReport
  const candidates = result?.candidates ?? []
  const isEmpty = state.status === 'ready' && candidates.length === 0
  const title = candidates.length ? '비슷한 습득물을 찾았어요!'
    : isEmpty && demoScenario ? '아직 비슷한 습득물이 없어요.' : '자동 매칭 결과'
  const emptyMessage = demoScenario
    ? result?.report.status === 'CLOSED' ? '종료한 예시 신고에 표시할 추천 결과가 없습니다.' : '새로운 습득물이 등록되면 다시 확인할 수 있어요.'
    : '아직 비슷한 습득물이 등록되지 않았어요. 나중에 다시 확인해 보세요.'
  const intro = isEmpty
    ? emptyMessage
    : candidates.length ? '신고하신 분실물과 비슷한 습득물을 확인해 보세요.' : undefined

  return (
    <main className="site-container match-page" id="main-content">
      <header className="match-intro">
        <div>
          <h1>{title}</h1>
          {intro && <p>{intro}</p>}
        </div>
        <Hanbi className="match-mascot" compact />
      </header>

      {demoScenario && <DemoControls scenario={demoScenario} example={demoExample} />}
      {registered && <p className="match-registration" role="status">분실 신고를 등록했습니다.</p>}
      {report && <MatchReportSummary report={report} />}
      {!demoScenario && report?.status === 'CLOSED' && <p className="match-registration">종료된 분실 신고는 신규 신청에 연결할 수 없습니다.</p>}

      {candidates.length > 0 && (
        <section className="match-results" aria-labelledby="match-results-title">
          <div className="match-results__heading">
            <h2 id="match-results-title">추천 습득물 <span>{candidates.length}건</span></h2>
            <p>매칭 점수는 후보의 유사도를 비교하는 값입니다.</p>
          </div>
          <ol className="match-grid">
            {candidates.map((candidate, index) => (
              <li key={candidate.id}>
                <MatchCandidateCard candidate={candidate} rank={index + 1} reportId={reportId} canLinkReport={report?.status === 'OPEN'} demoScenario={demoScenario} />
              </li>
            ))}
          </ol>
        </section>
      )}

      {state.status !== 'ready' && <MatchStateNotice status={state.status} isDemo={Boolean(demoScenario)} onRetry={onRetry} />}

      <footer className="match-footer">
        {onRefresh && state.status === 'ready' && <button className="secondary-link" type="button" onClick={onRefresh}>후보 다시 조회</button>}
        <a className="secondary-link" href="/found"><Icon name="search" size={18} />다른 습득물 검색하기</a>
        <a className="primary-link" href="/my?tab=reports">내 신고·신청으로 이동</a>
      </footer>
    </main>
  )
}

export function DemoMatchResultsPage({ params }: { params: URLSearchParams }) {
  const scenario = getMatchDemoScenario(params.get('scenario')) ?? 'three'
  const example = params.get('example')
  if (example === null || example === DEMO_MATCH_LOST_REPORT_ID) {
    return <MatchResultsPage state={getDemoMatchState(scenario)} demoScenario={scenario} demoExample={example} />
  }

  const lostReport = demoMyActivity.lostReports.find(({ id }) => id === example)
  const state: MatchViewState = lostReport ? {
    status: 'ready',
    result: { report: lostReport, candidates: [] },
  } : { status: 'not-found' }
  return <MatchResultsPage state={state} demoScenario="empty" demoExample={example} />
}

function matchError(error: unknown): MatchViewState {
  if (error instanceof ApiError && error.status === 403) return { status: 'forbidden' }
  if (error instanceof ApiError && error.status === 404) return { status: 'not-found' }
  return { status: 'error' }
}

export function ReportMatchResultsPage({ reportId, receipt }: { reportId: string; receipt?: ApiCreatedLostItem }) {
  const id = Number(reportId)
  const validId = /^\d+$/.test(reportId) && Number.isSafeInteger(id) && id > 0
  const { view } = useHandovers()
  const [receiptRevision] = useState(view.activityRevision)
  const [useReceipt, setUseReceipt] = useState(Boolean(receipt))
  const currentReceipt = useReceipt && view.activityRevision === receiptRevision ? receipt : undefined

  const loadReport = useCallback(async (signal: AbortSignal) => toLostItemView(await lostItemsApi.getById(id, signal)), [id])
  const report = useReadQuery(loadReport, liveAuth && validId)
  const loadMatches = useCallback(async (signal: AbortSignal) => {
    return toMatchCandidates(currentReceipt ?? await matchesApi.getByReportId(id, signal))
  }, [id, currentReceipt])
  const matches = useReadQuery(loadMatches, report.result.status === 'ready', undefined, view.activityRevision)

  function refreshMatches() {
    setUseReceipt(false)
    matches.retry()
  }

  if (!liveAuth) return <MatchResultsPage state={{ status: 'unavailable' }} />

  let state: MatchViewState = { status: 'loading' }
  if (!validId) state = { status: 'not-found' }
  else if (report.result.status === 'error') state = matchError(report.result.error)
  else if (report.result.status === 'ready') {
    if (matches.result.status === 'error') state = matchError(matches.result.error)
    else if (matches.result.status === 'ready') state = {
      status: 'ready',
      result: { report: report.result.data, candidates: matches.result.data },
    }
  }
  const mayShowReport = state.status !== 'forbidden' && state.status !== 'not-found'

  return <MatchResultsPage
    reportId={reportId}
    state={state}
    verifiedReport={mayShowReport && report.result.status === 'ready' ? report.result.data : undefined}
    registered={mayShowReport && Boolean(receipt)}
    onRetry={report.result.status === 'error' ? report.retry : refreshMatches}
    onRefresh={refreshMatches}
  />
}
