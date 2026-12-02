import type { AuthRole } from '../types/auth'
import { getAdminSection } from './adminRoutes'
import { getFoundItemId } from './foundItemRoutes'
import { getHandoverId } from './handoverRoutes'
import { getMatchReportId } from './matchRoutes'

export function protectedAudience(path: string, params: URLSearchParams) {
  if (getAdminSection(path)) return 'admin'
  if (path === '/found' || getFoundItemId(path)) return 'both'
  if (['/my', '/report', '/report/lost', '/report/found'].includes(path) || getMatchReportId(path) || getHandoverId(path)
    || (path === '/account' && params.get('tab') === 'notifications')) return 'student'
}

export function loginLink(next: string, admin = false) {
  const params = new URLSearchParams({ next })
  if (admin) params.set('role', 'admin')
  return '/account?' + params
}

export function afterLogin(role: AuthRole, next: string | null) {
  if (role === 'admin') return '/admin'
  if (next?.startsWith('/') && !next.startsWith('//') && !next.includes('\\') && !/\s/u.test(next)) {
    const url = new URL(next, window.location.origin)
    const audience = protectedAudience(url.pathname, url.searchParams)
    if (url.origin === window.location.origin && (audience === 'student' || audience === 'both')) {
      return url.pathname + url.search
    }
  }
  return '/'
}
