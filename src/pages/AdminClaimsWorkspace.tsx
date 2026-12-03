import { useCallback, useState } from 'react'
import { getAdminHandoverPath, getAdminItemsPath, getAdminPath } from '../app/adminRoutes'
import { useReadQuery } from '../hooks/useReadQuery'
import { adminClaimsService } from '../services/adminClaims'
import { adminDashboardApi } from '../services/adminDashboard'
import { ADMIN_ITEM_STATUSES } from '../data/adminItemStatuses'
import type { AdminClaimReviewAction } from '../types/adminClaims'
import { AdminClaimsPage } from './AdminClaimsPage'

export function AdminClaimsWorkspace({ foundItemId }: { foundItemId?: string }) {
  const read = useCallback((signal: AbortSignal) => adminClaimsService.list({ foundItemId }, signal), [foundItemId])
  const { result, retry } = useReadQuery(read)
  const [reviewedId, setReviewedId] = useState<string>()
  const readLatest = useCallback(async (signal: AbortSignal) => {
    const [summary, groups] = await Promise.all([
      adminDashboardApi.getSummary(signal),
      adminClaimsService.list({ foundItemId: foundItemId ? undefined : reviewedId }, signal),
    ])
    return { summary, groups }
  }, [foundItemId, reviewedId])
  const latest = useReadQuery(readLatest, reviewedId !== undefined)
  const current = latest.result.status === 'ready' ? latest.result.data : undefined
  // The focused page has the item history. The default page has the pending queue.
  const primary = result.status === 'ready' ? result.data : undefined
  const history = foundItemId ? primary : current?.groups
  const queue = foundItemId ? current?.groups : primary
  const group = history?.status === 'ready' ? history.groups.find(row => row.item.id === reviewedId) : undefined
  const status = ADMIN_ITEM_STATUSES.find(entry => entry.status === group?.item.status)

  async function review(action: AdminClaimReviewAction, groupId: string, claimId: string, reason?: string) {
    const response = action === 'approve' ? await adminClaimsService.approve(claimId) : await adminClaimsService.reject(claimId, reason)
    setReviewedId(groupId)
    retry()
    latest.retry()
    return response
  }

  return (
    <>
      <AdminClaimsPage
        state={result.status === 'ready' ? result.data : result.status === 'error' ? { status: 'error' } : result}
        focusedId={foundItemId} onRetry={retry} onReview={review}
        getItemsHref={() => getAdminItemsPath('CLAIM_REQUESTED')} getClaimsHref={() => getAdminPath('claims')}
        getHandoversHref={(item, response) => getAdminHandoverPath(item.item.id, response?.handover.id ?? item.handoverId)}
      />
      {reviewedId && <section className="admin-claims-preview" aria-label="처리 대상의 최신 상태">
        {current && group && status && queue?.status === 'ready' ? <>
          <p>{group.item.name} · {status.label} · 전체 {status.label} 물품 {current.summary.counts[status.status]}건 · 검토 대기 물품 {queue.groups.length}건</p>
          <a className="secondary-link" href={getAdminPath('claims', undefined, new URLSearchParams({ foundItemId: reviewedId }))}>이 물품 신청 이력 보기</a>
        </> : latest.result.status === 'loading' || result.status === 'loading' ? <p role="status">최신 상태를 확인하고 있습니다.</p> : <>
          <p role="status">처리 대상의 최신 상태를 확인할 수 없습니다.</p>
          <button type="button" className="secondary-link" onClick={() => { retry(); latest.retry() }}>조회 다시 시도</button>
        </>}
      </section>}
    </>
  )
}
