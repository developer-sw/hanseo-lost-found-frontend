import { useCallback, useState } from 'react'
import { getAdminHandoversPath } from '../app/adminRoutes'
import { useReadQuery } from '../hooks/useReadQuery'
import { adminHandoversService } from '../services/adminHandovers'
import type { AdminHandoversQuery } from '../types/adminHandovers'
import { AdminHandoversPage } from './AdminHandoversPage'

export function AdminHandoversWorkspace({ query }: { query: AdminHandoversQuery }) {
  const { filter, foundItemId, handoverId, from, to } = query
  const [start, setStart] = useState(from ?? '')
  const [end, setEnd] = useState(to ?? '')
  const invalid = Boolean(start && end && start > end)
  const read = useCallback((signal: AbortSignal) => adminHandoversService.list({ filter, foundItemId, handoverId, from, to }, signal),
    [filter, foundItemId, handoverId, from, to])
  const { result, retry } = useReadQuery(read, !(from && to && from > to))
  const loadDetail = useCallback(async (id: string, signal?: AbortSignal) => {
    const response = await adminHandoversService.getById(id, signal)
    if (id === handoverId && foundItemId && response.status === 'ready' && response.handover.item.id !== foundItemId) return { status: 'not-found' } as const
    return response
  }, [foundItemId, handoverId])

  const dates = <form className="admin-handovers__dates" action={getAdminHandoversPath('ongoing')} method="get" onSubmit={event => {
    if (invalid) event.preventDefault()
  }}>
    {filter !== 'ongoing' && <input type="hidden" name="status" value={filter} />}
    <label>주인 확정 시작일<input type="date" name="from" value={start} onChange={event => setStart(event.target.value)} /></label>
    <label>종료일<input type="date" name="to" value={end} onChange={event => setEnd(event.target.value)} /></label>
    <button type="submit" className="secondary-link" disabled={invalid}>기간 조회</button>
    {(start || end || from || to) && <a className="secondary-link" href={getAdminHandoversPath(filter)}>기간 초기화</a>}
    {invalid && <p role="alert">시작일은 종료일과 같거나 빨라야 합니다.</p>}
  </form>
  return <AdminHandoversPage
    state={from && to && from > to ? { status: 'error' } : result.status === 'ready' ? result.data : result.status === 'error' ? { status: 'error' } : result}
    filter={filter} loadDetail={loadDetail} dateControl={dates}
    getFilterHref={status => getAdminHandoversPath(status, undefined, undefined, { from, to })} onRefresh={retry}
  />
}
