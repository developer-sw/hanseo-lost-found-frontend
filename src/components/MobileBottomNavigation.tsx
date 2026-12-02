import { getMyActivityPath, getMyActivityTab } from '../app/myActivityRoutes'
import { useAuth } from '../hooks/useAuth'
import { liveAuth } from '../services/config'
import { loginLink } from '../app/authRoutes'
import { Icon, type IconName } from './Icon'

type MobileBottomNavigationProps = {
  pathname: string
  search: string
}

const myClaimsHref = getMyActivityPath('claims')

const mobileLinks: { label: string; href: string; icon: IconName }[] = [
  { label: '홈', href: '/', icon: 'home' },
  { label: '검색', href: '/found', icon: 'search' },
  { label: '신고·등록', href: '/report', icon: 'edit' },
  { label: '내 신청', href: myClaimsHref, icon: 'bookmark' },
  { label: 'MY', href: '/my', icon: 'user' },
]

export function MobileBottomNavigation({ pathname, search }: MobileBottomNavigationProps) {
  const auth = useAuth()
  const accountHref = !liveAuth ? '/my' : auth.status !== 'authenticated' ? loginLink('/my') : auth.user.role === 'admin' ? '/admin' : '/my'
  const sectionHref = `/${pathname.split('/')[1]}`
  const isClaimsTab = sectionHref === '/my' && getMyActivityTab(new URLSearchParams(search)) === 'claims'
  const activeHref = isClaimsTab ? myClaimsHref : sectionHref

  return (
    <nav className="mobile-navigation" aria-label="하단 메뉴">
      {mobileLinks.map(({ label, href, icon }) => {
        const isActive = href === activeHref || (liveAuth && label === 'MY' && pathname.startsWith('/account') && !search.includes('notifications'))
        return (
          <a className="mobile-navigation__link" href={label === 'MY' ? accountHref : href} aria-current={isActive ? 'page' : undefined} key={href}>
            <Icon name={isActive && icon === 'home' ? 'home-filled' : icon} size={22} />
            <span>{label}</span>
          </a>
        )
      })}
    </nav>
  )
}
