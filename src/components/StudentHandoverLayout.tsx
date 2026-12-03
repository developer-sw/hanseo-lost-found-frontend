import { useEffect, useRef, useState, type ReactNode } from 'react'
import { getHandoverId, getHandoverPath } from '../app/handoverRoutes'
import { HandoverContext, useHandovers } from '../hooks/useHandover'
import { LiveHandoverPanel } from '../pages/HandoverPage'
import { HandoverSession } from '../services/handoverSession'
import { Icon } from './Icon'

function ActiveHandovers({ detailId }: { detailId?: string }) {
  const { view, session } = useHandovers()
  const ids = view.activeIds.filter(id => id !== detailId)
  const receipt = view.completedId && view.completedId !== detailId ? view.entries[view.completedId]?.state : undefined
  if (!ids.length && view.listStatus !== 'error' && receipt?.status !== 'ready') return null

  return (
    <aside className="site-container active-handovers" id="active-handovers" aria-label="진행 중인 전달" tabIndex={-1}>
      {ids.length > 0 && <div className="active-handovers__heading">
        <h2><Icon name="map-pin" size={19} /> {detailId ? '다른 진행 중인 전달' : '진행 중인 전달'} <span>{ids.length}건</span></h2>
        <button type="button" className="secondary-link" onClick={session.refresh}>새로고침</button>
      </div>}
      {view.listStatus === 'error' && <p className="handover-panel__issue" role="status">
        진행 중인 전달 목록을 확인하지 못했습니다. <button type="button" onClick={session.refresh}>다시 시도</button>
      </p>}
      {ids.map(id => <LiveHandoverPanel key={id} handoverId={id} embedded />)}
      {receipt?.status === 'ready' && <p className="handover-panel__note active-handovers__receipt" role="status">
        <strong>{receipt.snapshot.handover.item.name}</strong> 수령이 완료되었습니다. <a id="handover-completion-link" href={getHandoverPath(receipt.snapshot.handover.handoverId)}>완료 내역 보기</a>
      </p>}
    </aside>
  )
}

export function StudentHandoverLayout({ pathname, children }: { pathname: string; children: ReactNode }) {
  const detailId = getHandoverId(pathname)
  const [session] = useState(() => new HandoverSession())
  const previousPath = useRef(pathname)
  useEffect(() => {
    const stop = session.start(detailId, !document.hidden)
    function visibility() { session.setVisible(!document.hidden) }
    function focus() { if (!document.hidden) session.refresh() }
    document.addEventListener('visibilitychange', visibility)
    window.addEventListener('focus', focus)
    window.addEventListener('pagehide', stop)
    return () => {
      window.removeEventListener('pagehide', stop)
      window.removeEventListener('focus', focus)
      document.removeEventListener('visibilitychange', visibility)
      stop()
    }
  }, [session, detailId])

  useEffect(() => {
    if (previousPath.current !== pathname) {
      previousPath.current = pathname
      session.pageChanged()
    }
  }, [session, pathname])

  return <HandoverContext.Provider value={session}>
    <ActiveHandovers detailId={detailId} />
    {children}
  </HandoverContext.Provider>
}
