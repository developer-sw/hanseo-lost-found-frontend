import { NotificationList } from '../components/NotificationList'

export function NotificationsPage() {
  return (
    <main className="site-container inner-page notifications-page" id="main-content">
      <header><h1>알림</h1><p>수령 신청과 물품 전달에 관한 최근 알림 30건을 확인할 수 있습니다.</p></header>
      <section className="notification-inbox" aria-label="학생 알림">
        <NotificationList />
      </section>
    </main>
  )
}
