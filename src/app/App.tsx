import { Fragment, lazy, Suspense, useState } from 'react'
import type { ApiCreatedLostItem } from '../types/studentApi'
import { StudentHandoverLayout } from '../components/StudentHandoverLayout'
import { Header } from '../components/Header'
import { LoginForm } from '../components/LoginForm'
import { MobileBottomNavigation } from '../components/MobileBottomNavigation'
import { SignupForm } from '../components/SignupForm'
import { AdminPage } from '../pages/AdminPage'
import { AdminDashboardNotice } from '../pages/AdminDashboardPage'
import { AuthPage } from '../pages/AuthPage'
import { FoundItemDetailPage } from '../pages/FoundItemDetailPage'
import { FoundItemsPage } from '../pages/FoundItemsPage'
import { FoundReportPage } from '../pages/FoundReportPage'
import { GuidePage } from '../pages/GuidePage'
import { HandoverPage, HandoverPageNotice } from '../pages/HandoverPage'
import { HomePage } from '../pages/HomePage'
import { LostReportPage } from '../pages/LostReportPage'
import { DemoMatchResultsPage, ReportMatchResultsPage } from '../pages/MatchResultsPage'
import { MyActivityPage } from '../pages/MyActivityPage'
import { NotificationsPage } from '../pages/NotificationsPage'
import { PendingPage } from '../pages/PendingPage'
import { useAuth } from '../hooks/useAuth'
import { liveAuth } from '../services/config'
import { restoreSession } from '../services/session'
import { sessionPage } from '../pages/SessionPage'
import { getAdminSection } from './adminRoutes'
import { getFoundItemId, getFoundItemPath } from './foundItemRoutes'
import { getHandoverId, HANDOVER_DEMO_PATH } from './handoverRoutes'
import { getMatchReportId, getMatchResultPath, MATCH_DEMO_PATH } from './matchRoutes'

const AdminDemoPage = import.meta.env.DEV ? lazy(() => import('../pages/AdminDemoPage')) : undefined
const HandoverDemoPage = import.meta.env.DEV && !liveAuth ? lazy(() => import('../pages/HandoverDemoPage')) : undefined

function LostReportFlow({ reportId, onNavigate }: { reportId?: string; onNavigate?: (path: string) => void }) {
  const [receipt, setReceipt] = useState<ApiCreatedLostItem>()

  function onCreated(result: ApiCreatedLostItem) {
    window.history.replaceState(null, '', getMatchResultPath(String(result.lostItemId)))
    setReceipt(result)
    onNavigate?.(getMatchResultPath(String(result.lostItemId)))
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  const receiptId = receipt ? String(receipt.lostItemId) : undefined
  const activeId = reportId ?? receiptId
  if (!activeId) return <LostReportPage onCreated={liveAuth ? onCreated : undefined} />
  return <ReportMatchResultsPage key={activeId} reportId={activeId} receipt={activeId === receiptId ? receipt : undefined} />
}

function FoundReportFlow({ itemId, params, onNavigate }: { itemId?: string; params: URLSearchParams; onNavigate?: (path: string) => void }) {
  const [createdId, setCreatedId] = useState<string>()

  function onCreated(id: number) {
    const itemId = String(id)
    const path = getFoundItemPath(itemId)
    window.history.replaceState(null, '', path)
    setCreatedId(itemId)
    onNavigate?.(path)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }

  if (onNavigate && !createdId) return <FoundReportPage onCreated={liveAuth ? onCreated : undefined} />
  const activeId = itemId ?? createdId
  return <FoundItemDetailPage key={activeId} itemId={activeId} params={params} registered={Boolean(createdId && createdId === activeId)} />
}

function renderPage(pathname: string, params: URLSearchParams, onNavigate: (path: string) => void) {
  if (HandoverDemoPage && pathname === HANDOVER_DEMO_PATH) {
    return (
      <Suspense fallback={<HandoverPageNotice status="loading" />}>
        <HandoverDemoPage params={params} />
      </Suspense>
    )
  }

  switch (pathname) {
    case '/':
      return <HomePage />
    case '/found':
      return <FoundItemsPage params={params} />
    case '/guide':
      return <GuidePage />
    case '/report':
      return (
        <PendingPage title="신고·등록" message="필요한 신고 유형을 선택해 주세요.">
          <div className="page-actions">
            <a className="primary-link" href="/report/lost">분실물 신고</a>
            <a className="secondary-link" href="/report/found">습득물 등록</a>
          </div>
        </PendingPage>
      )
    case '/report/lost':
      return <LostReportFlow onNavigate={onNavigate} />
    case MATCH_DEMO_PATH:
      return !liveAuth || import.meta.env.DEV ? <DemoMatchResultsPage params={params} />
        : <PendingPage title="페이지를 찾을 수 없습니다" message="주소를 확인하거나 홈으로 돌아가 주세요." />
    case '/report/found':
      return <FoundReportFlow params={params} onNavigate={onNavigate} />
    case '/my':
      return <MyActivityPage params={params} />
    case '/account':
      return params.get('tab') === 'notifications'
        ? liveAuth ? <NotificationsPage /> : <PendingPage title="알림" message="알림은 학생 계정으로 로그인하면 확인할 수 있습니다." />
        : (
          <AuthPage title="로그인" description="이용할 계정 유형을 선택해 주세요.">
            <LoginForm initialRole={params.get('role') === 'admin' ? 'admin' : 'student'} />
          </AuthPage>
        )
    case '/account/signup':
      return (
        <AuthPage title="학생 회원가입" description="학생 계정에 사용할 정보를 입력해 주세요.">
          <SignupForm />
        </AuthPage>
      )
    default: {
      const reportId = getMatchReportId(pathname)
      if (reportId) return <LostReportFlow reportId={reportId} />

      if (pathname.startsWith('/found/')) {
        const itemId = getFoundItemId(pathname)
        return <FoundReportFlow itemId={itemId} params={params} />
      }

      const handoverId = getHandoverId(pathname)
      if (handoverId) return <HandoverPage key={handoverId} handoverId={handoverId} />

      return <PendingPage title="페이지를 찾을 수 없습니다" message="주소를 확인하거나 홈으로 돌아가 주세요." />
    }
  }
}

export function App() {
  const auth = useAuth()
  const [navigatedPath, setNavigatedPath] = useState<string>()
  const pathname = navigatedPath ?? window.location.pathname
  const { search } = window.location
  const params = new URLSearchParams(search)

  if (AdminDemoPage) {
    const section = getAdminSection(pathname, '/admin/demo')
    if (section) {
      return (
        <Suspense fallback={<PendingPage title="관리자 데모" message="데모 화면을 불러오는 중입니다." />}>
          <AdminDemoPage section={section} params={params} />
        </Suspense>
      )
    }
  }

  const adminSection = getAdminSection(pathname)
  if (!liveAuth && adminSection) return <>
    <a className="skip-link" href="#main-content">본문으로 바로 이동</a>
    <Header pathname={pathname} search={search} />
    <main className="site-container inner-page" id="main-content">
      <h1>관리자 페이지</h1>
      <AdminDashboardNotice status="sign-in-required" resource="access" />
    </main>
  </>
  if (liveAuth && adminSection && auth.status === 'authenticated' && auth.user.role === 'admin') {
    return <AdminPage key={auth.user.adminId} accountName={auth.user.name} section={adminSection} params={params} />
  }

  const handoverDemo = HandoverDemoPage && pathname === HANDOVER_DEMO_PATH
  const guarded = liveAuth && !handoverDemo ? sessionPage(pathname, params, auth) : undefined

  const showStatus = liveAuth && !guarded && !handoverDemo
  // Discard page-local data and open dialogs when the verified account changes.
  const user = auth.status === 'authenticated' ? auth.user : undefined
  const pageKey = user ? (user.role === 'student' ? 'student/' + user.studentId : 'admin/' + user.adminId) : 'public'
  const header = <Header pathname={pathname} search={search} />
  const page = <>
    {showStatus && auth.status === 'expired' && <p className="site-container session-notice" role="status">세션이 만료되었습니다. <a href="/account">다시 로그인</a></p>}
    {showStatus && auth.status === 'error' && <div className="site-container session-notice" role="status">{auth.message} <button type="button" onClick={restoreSession}>다시 시도</button></div>}
    {guarded ?? renderPage(pathname, params, setNavigatedPath)}
  </>

  return (
    <>
      <a className="skip-link" href="#main-content">본문으로 바로 이동</a>
      {liveAuth && user?.role === 'student' && pathname !== HANDOVER_DEMO_PATH && !adminSection && !pathname.startsWith('/admin/')
        ? <StudentHandoverLayout key={pageKey} pathname={pathname} header={header}>{page}</StudentHandoverLayout>
        : <Fragment key={pageKey}>{header}{page}</Fragment>}
      <MobileBottomNavigation pathname={pathname} search={search} />
    </>
  )
}
