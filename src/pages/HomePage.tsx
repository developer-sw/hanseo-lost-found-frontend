import { ActionCards } from '../components/ActionCards'
import { CategoryNavigation } from '../components/CategoryNavigation'
import { HeroSection } from '../components/HeroSection'
import { ProcessOverview } from '../components/ProcessOverview'
import { RecentFoundItems } from '../components/RecentFoundItems'
import { foundItems } from '../data/foundItems'
import { useAuth } from '../hooks/useAuth'
import { liveAuth } from '../services/config'
import { loginLink } from '../app/authRoutes'
import { getHandoverPath } from '../app/handoverRoutes'
import { Icon } from '../components/Icon'
import { useReadQuery } from '../hooks/useReadQuery'
import { catalogApi } from '../services/catalog'
import { readFoundItems } from '../services/foundItems'
import { handoversApi } from '../services/handovers'
import { myActivityApi } from '../services/myActivity'
import '../styles/home.css'

export function HomePage() {
  return liveAuth ? <ApiHomePage /> : (
    <main id="main-content" className="home-page">
      <HeroSection />
      <div className="site-container home-sections">
        <ActionCards />
        <CategoryNavigation />
        <ProcessOverview />
        <RecentFoundItems items={foundItems.slice(0, 3)} />
      </div>
    </main>
  )
}

const readRecent = (signal: AbortSignal) => readFoundItems.list({ size: 3 }, signal)

function ApiHomePage() {
  const auth = useAuth()
  const signedIn = auth.status === 'authenticated'
  const student = signedIn && auth.user.role === 'student'
  const categories = useReadQuery(catalogApi.listCategories)
  const recent = useReadQuery(readRecent, signedIn, auth)
  const summary = useReadQuery(myActivityApi.getSummary, student, auth)
  const handovers = useReadQuery(handoversApi.listActive, student, auth)
  const active = handovers.result.status === 'ready' ? handovers.result.data[0]?.handoverId : undefined
  const handoverHref = active ? getHandoverPath(String(active)) : '/guide#handover'

  let recentNotice
  if (!signedIn) {
    recentNotice = auth.status === 'checking' || auth.status === 'error'
      ? <p>계정 확인 후 목록을 이용할 수 있습니다.</p>
      : <p><a href={loginLink('/found')}>로그인</a> 후 습득물을 확인할 수 있습니다.</p>
  } else if (recent.result.status === 'loading') {
    recentNotice = <p role="status">최근 습득물을 불러오는 중입니다.</p>
  } else if (recent.result.status === 'error') {
    recentNotice = <p role="status">최근 습득물을 불러오지 못했습니다. <button type="button" className="secondary-link" onClick={recent.retry}>다시 시도</button></p>
  } else if (!recent.result.data.items.length) {
    recentNotice = <p>표시할 습득물이 없습니다.</p>
  }

  const activity = (
    <aside className="my-activity" aria-labelledby="my-activity-title">
      <h2 id="my-activity-title"><Icon name="clipboard" size={23} /> 내 진행 현황</h2>
      {!signedIn && <p>학생 계정으로 로그인 후 확인할 수 있어요.</p>}
      {signedIn && !student && <p>학생 계정에서 내 진행 현황을 확인할 수 있어요.</p>}
      {student && summary.result.status === 'loading' && <p role="status">내 진행 현황을 불러오는 중입니다.</p>}
      {student && summary.result.status === 'error' && <p role="status">진행 현황을 불러오지 못했습니다. <button type="button" className="secondary-link" onClick={summary.retry}>다시 시도</button></p>}
      <ul>
        {student && summary.result.status === 'ready' && <>
          <li><a href="/my?tab=reports"><Icon name="edit" size={20} /><span>분실 신고</span><strong>{summary.result.data.lostItemCount}건</strong></a></li>
          <li><a href="/my?tab=found"><Icon name="box" size={20} /><span>습득 신고</span><strong>{summary.result.data.foundItemCount}건</strong></a></li>
          <li><a href="/my?tab=claims"><Icon name="clipboard" size={20} /><span>수령 신청</span><strong>{summary.result.data.claimCount}건</strong></a></li>
        </>}
        <li><a className="my-activity__guide" href={handoverHref}><Icon name="users" size={20} /><span>{active ? '진행 중인 전달' : '전달 방법 안내'}</span><Icon name="chevron-right" size={16} /></a></li>
      </ul>
      {student && handovers.result.status === 'error' && <p role="status">전달 현황을 불러오지 못했습니다. <button type="button" className="secondary-link" onClick={handovers.retry}>다시 시도</button></p>}
    </aside>
  )
  return (
    <main id="main-content" className="home-page">
      <HeroSection />
      <div className="site-container home-sections">
        <ActionCards handoverHref={handoverHref} />
        {categories.result.status === 'ready' && categories.result.data.length > 0 && <CategoryNavigation categories={categories.result.data} />}
        {categories.result.status === 'loading' && <p role="status">카테고리를 불러오는 중입니다.</p>}
        {categories.result.status === 'error' && <p role="status">카테고리를 불러오지 못했습니다. <button type="button" className="secondary-link" onClick={categories.retry}>다시 시도</button></p>}
        <ProcessOverview />
        <RecentFoundItems items={recent.result.status === 'ready' ? recent.result.data.items : undefined} notice={recentNotice && <div className="page-panel">{recentNotice}</div>} activity={activity} />
      </div>
    </main>
  )
}
