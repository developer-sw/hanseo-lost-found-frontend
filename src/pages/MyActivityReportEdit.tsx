import { useCallback } from 'react'
import { getMyActivityPath } from '../app/myActivityRoutes'
import { FoundReportForm } from '../components/FoundReportForm'
import { Hanbi } from '../components/Hanbi'
import { Icon } from '../components/Icon'
import { LostReportForm } from '../components/LostReportForm'
import { useReadQuery } from '../hooks/useReadQuery'
import { ApiError } from '../services/apiClient'
import { readReportCatalog } from '../services/catalog'
import { foundItemsApi } from '../services/foundItems'
import { lostItemsApi } from '../services/lostReports'
import { getMyActivityMutationFeedback, toActivityMutationFailure } from '../utils/myActivityFeedback'
import { toFoundItemDetailView, toLostItemView } from '../utils/studentApiAdapters'

export function MyActivityReportEdit({ tab, reportId }: { tab: 'lost' | 'found'; reportId: string }) {
  const id = Number(reportId)
  const validId = /^\d+$/.test(reportId) && Number.isSafeInteger(id) && id > 0
  const returnHref = getMyActivityPath(tab)
  const load = useCallback(async (signal: AbortSignal) => {
    if (tab === 'lost') {
      const [report, catalog] = await Promise.all([lostItemsApi.getById(id, signal), readReportCatalog(signal)])
      if (report.status !== 'OPEN') throw new ApiError('conflict', '', { code: 'LOST_ITEM_CLOSED' })
      return { tab, initial: toLostItemView(report), catalog }
    }
    const [report, catalog] = await Promise.all([foundItemsApi.getById(id, signal), readReportCatalog(signal)])
    if (!report.isMine) throw new ApiError('forbidden', '', { status: 403 })
    if (report.status !== 'STORED') throw new ApiError('conflict', '', { code: 'ITEM_LOCKED' })
    return { tab, initial: toFoundItemDetailView(report), catalog }
  }, [tab, id])
  const { result, retry } = useReadQuery(load, validId)
  const title = tab === 'lost' ? '분실 신고 수정' : '습득 신고 수정'
  const error = !validId ? 'not-found'
    : result.status === 'error' ? toActivityMutationFailure(result.error) : undefined
  const mayRetry = error === 'unknown-result'
  const initial = result.status === 'ready' ? result.data : undefined

  return (
    <main className={tab === 'found' ? 'site-container report-page my-activity-edit found-report-page' : 'site-container report-page my-activity-edit'} id="main-content">
      <a className="back-link" href={returnHref}><Icon name="arrow-left" size={18} />목록으로 돌아가기</a>
      <header className="report-intro">
        <div className="report-intro__copy">
          <h1>{title}</h1>
          {initial && <p>{initial.tab === 'lost' ? initial.initial.itemName : initial.initial.name}의 신고 내용을 수정해 주세요.</p>}
        </div>
        <Hanbi className="report-mascot" compact />
      </header>
      <div className="report-card">
        {error ? (
          <div role="status">
            <p>{mayRetry ? '신고 상세 또는 선택 목록을 불러오지 못했습니다.'
              : getMyActivityMutationFeedback(error)}</p>
            {mayRetry && <button type="button" className="secondary-link" onClick={retry}>다시 시도</button>}
          </div>
        ) : initial ? (
          <>
            <p className="report-demo-notice" id="my-edit-notice"><Icon name="info" size={18} />수정한 내용을 확인한 뒤 저장해 주세요.</p>
            {initial.tab === 'lost'
              ? <LostReportForm apiEdit={{ ...initial, returnHref, onSave: (request) => lostItemsApi.update(id, request) }} />
              : <FoundReportForm apiEdit={{ ...initial, returnHref, onSave: (request) => foundItemsApi.update(id, request) }} />}
          </>
        ) : <p role="status">신고 정보를 불러오는 중입니다.</p>}
      </div>
    </main>
  )
}
