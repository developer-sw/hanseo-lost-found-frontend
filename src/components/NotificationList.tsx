import { useNotifications } from '../hooks/useNotifications'
import type { Notification } from '../services/notificationSession'
import type { ApiNotificationType } from '../types/activityApi'
import { Icon, type IconName } from './Icon'
import { KoreanDateTime } from './KoreanDateTime'
import '../styles/notifications.css'

const kinds = {
  CLAIM_RECEIVED: ['수령 신청 접수', 'clipboard'],
  CLAIM_APPROVED: ['주인 확정', 'shield-check'],
  CLAIM_REJECTED: ['수령 신청 거절', 'info'],
  HANDOVER_STARTED: ['전달 시작', 'map-pin'],
  HANDOVER_READY: ['상대방 이동 가능', 'clock'],
  HANDOVER_PLACE_SET: ['전달 장소 확정', 'map-pin-house'],
  HANDOVER_DONE: ['전달 완료', 'circle-check'],
} satisfies Record<ApiNotificationType, [string, IconName]>

function NotificationRow({ item, writing, failed, onRead, onOpen }: {
  item: Notification
  writing: boolean
  failed: boolean
  onRead: () => Promise<boolean>
  onOpen: () => void
}) {
  const [title, icon] = Object.hasOwn(kinds, item.type) ? kinds[item.type] : ['일반 알림', 'bell'] as const
  return (
    <li className="notification-row" data-unread={!item.isRead}>
      <span className="notification-row__icon"><Icon name={icon} size={20} /></span>
      <div>
        <div className="notification-row__heading"><strong>{title}</strong><span>{item.isRead ? '읽음' : '읽지 않음'}</span></div>
        <p>{item.message}</p>
        <div className="notification-row__actions">
          <KoreanDateTime value={item.createdAt} />
          {item.link ? <a href={item.link.href} onClick={event => {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
            if (item.isRead) { onOpen(); return }
            event.preventDefault()
            if (writing) return
            const link = event.currentTarget
            void onRead().then(ok => {
              if (ok && link.isConnected) {
                onOpen()
                window.location.assign(link.href)
              }
            })
          }}>관련 화면 <Icon name="arrow-right" size={15} /></a> : !item.isRead
            ? <button type="button" disabled={writing} onClick={() => void onRead()}>읽음 처리</button> : null}
          {failed && item.link && <a href={item.link.href} onClick={onOpen}>읽음 처리 없이 이동</a>}
        </div>
      </div>
    </li>
  )
}

export function NotificationList() {
  const { state, session } = useNotifications(true)
  const { items, unread, countFailed, listFailed, writing, writeError } = state
  if (state.unavailable) return <p className="notification-feedback" role="status">학생 알림을 이용할 수 없습니다. 계정과 접근 권한을 확인해 주세요.</p>

  return (
    <>
      <div className="notification-toolbar">
        <p>{unread === undefined ? (countFailed ? '읽지 않은 수 확인 불가' : '읽지 않은 수 확인 중')
          : <>읽지 않은 알림 <strong>{unread}건</strong></>}</p>
        <button className="secondary-link" type="button" disabled={writing || (unread === 0 && !countFailed)} onClick={() => void session.markAll()}>
          모두 읽음
        </button>
      </div>
      {countFailed && <p className="notification-feedback" role="status">
        {unread === undefined ? '읽지 않은 수를 확인하지 못했습니다.' : '마지막으로 확인한 읽지 않은 수입니다.'} <button className="secondary-link" type="button" onClick={session.refresh}>다시 시도</button>
      </p>}
      {listFailed && <p className="notification-feedback" role="status">
        {items ? '마지막으로 확인한 알림을 표시합니다.' : '알림을 불러오지 못했습니다.'} <button className="secondary-link" type="button" onClick={session.refresh}>목록 다시 시도</button>
      </p>}
      {writeError && <p className="notification-feedback" role="alert">{writeError.message} <button className="secondary-link" type="button" onClick={session.refresh}>상태 다시 확인</button></p>}
      {state.updatedCount !== undefined && <p className="notification-feedback" role="status">{state.updatedCount}건을 읽음 처리했습니다.</p>}
      <div className="notification-list-body">
        {items?.length ? <ul className="notification-list" aria-label="최근 알림">
          {items.map(item => <NotificationRow key={item.id} item={item} writing={writing} failed={writeError?.id === item.id}
            onRead={() => session.markRead(item)} onOpen={session.refreshActivity} />)}
        </ul> : items && !listFailed ? <p className="notification-empty"><Icon name="bell" size={23} /> 표시할 알림이 없습니다.</p>
          : !items && !listFailed ? <p className="notification-empty" role="status">알림을 불러오는 중입니다.</p> : null}
      </div>
    </>
  )
}
