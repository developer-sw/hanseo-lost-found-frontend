import { ADMIN_SECTIONS, getAdminSection } from '../app/adminRoutes'
import { loginLink, protectedAudience } from '../app/authRoutes'
import { getMatchReportId } from '../app/matchRoutes'
import { LogoutButton } from '../components/LogoutButton'
import { restoreSession } from '../services/session'
import type { AuthState } from '../types/auth'
import { AdminWorkspace } from './AdminPage'
import { PendingPage } from './PendingPage'

const titles: Record<string, string> = {
  '/report/found': '습득물 등록',
  '/account': '알림', '/my': '내 신고·신청',
}

// Public pages and the existing report type chooser use their regular layouts.
export function sessionPage(path: string, params: URLSearchParams, auth: AuthState) {
  const audience = protectedAudience(path, params)
  const account = !audience && (path === '/account' || path === '/account/signup')
  if (!audience && !account) return

  if (auth.status === 'checking') return <PendingPage title="로그인 상태 확인 중" message="서버에서 계정 정보를 확인하고 있습니다." />
  if (auth.status === 'error') {
    return <PendingPage title="로그인 상태를 확인할 수 없습니다" message={auth.message}>
      <button type="button" className="secondary-link" onClick={restoreSession}>다시 시도</button>
    </PendingPage>
  }
  if (auth.status !== 'authenticated') {
    if (account) return
    const expired = auth.status === 'expired'
    return <PendingPage title={expired ? '세션이 만료되었습니다' : '로그인이 필요합니다'} message={expired ? '다시 로그인하면 계속 이용할 수 있습니다.' : '로그인 후 이 화면을 이용할 수 있습니다.'}>
      <a className="primary-link" href={loginLink(path + window.location.search, audience === 'admin')}>로그인으로</a>
    </PendingPage>
  }
  const { user } = auth
  const admin = user.role === 'admin'
  if (audience && audience !== 'both' && audience !== user.role) {
    return <PendingPage title="접근 권한이 없습니다" message={admin ? '학생 계정 전용 화면입니다.' : '관리자 계정 전용 화면입니다.'}>
      <a className="secondary-link" href="/account">계정 확인</a>
    </PendingPage>
  }
  if (account || path === '/my') {
    return <PendingPage title={account ? '내 계정' : '내 신고·신청'} message={path === '/my' ? '내 신고·신청 내역 조회는 준비 중입니다.' : '다른 계정을 사용하려면 먼저 로그아웃해 주세요.'}>
      <p className="session-user"><strong>{user.name}</strong> · {admin ? '관리자' : '학생'}</p>
      <div className="page-actions">
        {account && <a className="primary-link" href={admin ? '/admin' : '/my'}>{admin ? '관리자 대시보드' : '마이페이지'}</a>}
        <LogoutButton />
      </div>
    </PendingPage>
  }
  const section = getAdminSection(path)
  if (section) {
    return <AdminWorkspace section={section} accountName={user.name}>
      <section className="page-panel">
        <h1>{ADMIN_SECTIONS.find(entry => entry.id === section)?.label}</h1>
        <p>관리자 업무 데이터 연동을 준비하고 있습니다.</p>
      </section>
    </AdminWorkspace>
  }
  if (path === '/report' || path === '/report/lost' || getMatchReportId(path) || audience === 'both') return
  const title = titles[path] ?? (path.startsWith('/found/') ? '습득물 상세' : path.startsWith('/handover/') ? '전달 진행' : '자동 매칭 결과')
  return <PendingPage title={title} message="이 화면의 실제 데이터 연동을 준비하고 있습니다." />
}
