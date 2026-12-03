import { useCallback, type ReactNode } from 'react'
import { ADMIN_ROOT, getAdminHandoversQuery, getAdminItemAction, getAdminItemsPath, getAdminItemsPage, getAdminItemStatusFilter, getAdminPath, type AdminSection } from '../app/adminRoutes'
import { AdminLayout } from '../components/AdminLayout'
import { useReadQuery } from '../hooks/useReadQuery'
import { adminDashboardApi } from '../services/adminDashboard'
import { adminItemsService } from '../services/adminItems'
import { adminReadFailure } from '../services/adminErrors'
import { AdminClaimsWorkspace } from './AdminClaimsWorkspace'
import { AdminDashboardPage } from './AdminDashboardPage'
import { AdminHandoversWorkspace } from './AdminHandoversWorkspace'
import { AdminItemsPage } from './AdminItemsPage'

export function AdminWorkspace({ section, base = ADMIN_ROOT, demo = false, accountName, children }: {
  section: AdminSection
  base?: string
  demo?: boolean
  accountName?: string
  children: ReactNode
}) {
  const getHref = (destination: AdminSection) => getAdminPath(destination, base)

  return (
    <AdminLayout activeSection={section} getHref={getHref} demo={demo} accountName={accountName}>
      {children}
    </AdminLayout>
  )
}

function listFailure(error: unknown) {
  const { status } = adminReadFailure(error)
  return { status: status === 'not-found' ? 'error' as const : status }
}

function Dashboard() {
  const { result, retry } = useReadQuery(adminDashboardApi.getSummary)
  const state = result.status === 'ready' ? { status: 'ready' as const, summary: result.data }
    : result.status === 'error' ? listFailure(result.error) : result
  return <AdminDashboardPage state={state} getHref={getAdminPath} getItemsHref={getAdminItemsPath} onRetry={retry} />
}

function Items({ params }: { params: URLSearchParams }) {
  const filter = getAdminItemStatusFilter(params.get('status'))
  const page = getAdminItemsPage(params)
  const read = useCallback((signal: AbortSignal) => adminItemsService.list(filter, page, signal), [filter, page])
  const { result, retry } = useReadQuery(read)
  const state = result.status === 'ready' ? result.data : result.status === 'error' ? listFailure(result.error) : result
  return <AdminItemsPage state={state} filter={filter} getFilterHref={getAdminItemsPath}
    getPageHref={next => getAdminItemsPath(filter, ADMIN_ROOT, undefined, next)}
    getAction={getAdminItemAction} loadDetail={adminItemsService.getById} onRetry={retry} />
}

export function AdminPage({ section, params, accountName }: { section: AdminSection; params: URLSearchParams; accountName?: string }) {
  return (
    <AdminWorkspace section={section} accountName={accountName}>
      {section === 'dashboard' && <Dashboard />}
      {section === 'items' && <Items params={params} />}
      {section === 'claims' && <AdminClaimsWorkspace foundItemId={params.get('foundItemId') ?? undefined} />}
      {section === 'handovers' && <AdminHandoversWorkspace query={getAdminHandoversQuery(params)} />}
    </AdminWorkspace>
  )
}
