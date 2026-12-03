import { toNotificationView } from '../utils/activityApiAdapters'
import { ApiError } from './apiClient'
import { notificationsApi } from './notifications'

export type Notification = ReturnType<typeof toNotificationView>

interface NotificationState {
  unread?: number
  items?: readonly Notification[]
  countFailed: boolean
  listFailed: boolean
  unavailable: boolean
  writing: boolean
  updatedCount?: number
  writeError?: { id?: string; message: string }
  activityRevision: number
}

const initial: NotificationState = {
  countFailed: false, listFailed: false, unavailable: false, writing: false, activityRevision: 0,
}

const interval = 30_000
const requestDeadline = 15_000

function isAuthError(error: unknown) {
  return error instanceof ApiError && (error.kind === 'session-expired' || error.kind === 'sign-in-required')
}

function checkedCount(value: number) {
  if (!Number.isSafeInteger(value) || value < 0) throw new ApiError('invalid-response', '알림 개수를 확인할 수 없습니다.')
  return value
}

export class NotificationSession {
  private state = initial
  private listeners = new Set<() => void>()
  private running = false
  private visible = false
  private listObservers = 0
  private reads: Partial<Record<'count' | 'list', AbortController>> = {}
  private write?: AbortController
  private timer?: ReturnType<typeof setTimeout>
  private api: typeof notificationsApi
  private onActivity?: () => void

  constructor(api = notificationsApi, onActivity?: () => void) {
    this.api = api
    this.onActivity = onActivity
  }

  snapshot = () => this.state
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private publish(changes: Partial<NotificationState>) {
    this.state = { ...this.state, ...changes }
    this.listeners.forEach(listener => listener())
  }

  start(visible: boolean) {
    this.running = true
    this.visible = visible
    const mount = new AbortController()
    queueMicrotask(() => { if (!mount.signal.aborted) this.refresh() })
    return () => {
      mount.abort()
      this.stop()
    }
  }

  private cancelReads() {
    clearTimeout(this.timer)
    this.reads.count?.abort()
    this.reads.list?.abort()
    this.reads = {}
  }

  private stop(unavailable = false) {
    this.running = false
    this.cancelReads()
    this.write?.abort()
    this.write = undefined
    this.state = initial
    this.publish({ unavailable })
  }

  setVisible(visible: boolean) {
    this.visible = visible
    if (visible) this.refresh()
    else this.cancelReads()
  }

  observeList() {
    this.listObservers++
    this.refresh()
    return () => { this.listObservers-- }
  }

  refresh = () => {
    void this.read('count', true)
    if (this.listObservers) void this.read('list')
  }

  refreshActivity = () => {
    this.onActivity?.()
    this.publish({ activityRevision: this.state.activityRevision + 1 })
  }

  private async read(kind: 'count' | 'list', activity = false) {
    if (!this.running || !this.visible || this.write || this.reads[kind]) return
    if (kind === 'count') clearTimeout(this.timer)
    const request = new AbortController()
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(requestDeadline)])
    this.reads[kind] = request
    try {
      if (kind === 'count') {
        const result = await this.api.getUnreadCount(signal)
        if (signal.aborted) return
        this.publish({ unread: checkedCount(result.unreadCount), countFailed: false })
        // A new event and a read in another tab can leave the count unchanged.
        if (activity) this.refreshActivity()
      } else {
        const items = (await this.api.list(signal)).map(toNotificationView)
        if (!signal.aborted) this.publish({ items, listFailed: false })
      }
    } catch (error) {
      if (request.signal.aborted) return
      if (isAuthError(error) || (error instanceof ApiError && error.kind === 'forbidden')) this.stop(true)
      else this.publish(kind === 'count' ? { countFailed: true } : { listFailed: true })
    } finally {
      if (this.reads[kind] === request) {
        delete this.reads[kind]
        if (kind === 'count' && this.running && this.visible) this.timer = setTimeout(this.refresh, interval)
      }
    }
  }

  async markRead(item: Notification) {
    if (!this.running) return false
    const current = this.state.items?.find(({ id }) => id === item.id) ?? item
    return current.isRead || this.mark(current.id)
  }

  markAll = () => this.mark()

  private async mark(id?: string) {
    if (!this.running || this.write || this.state.unavailable) return false
    const request = new AbortController()
    const signal = AbortSignal.any([request.signal, AbortSignal.timeout(requestDeadline)])
    this.cancelReads()
    this.write = request
    this.publish({ writing: true, writeError: undefined, updatedCount: undefined })
    let rereadList = id === undefined || this.listObservers > 0
    try {
      if (id === undefined) {
        const result = await this.api.markAllRead(signal)
        if (request.signal.aborted) return false
        this.publish({ updatedCount: checkedCount(result.updatedCount) })
      } else {
        const updated = toNotificationView(await this.api.markRead(Number(id), signal))
        if (request.signal.aborted) return false
        if (updated.id !== id || !updated.isRead) throw new ApiError('invalid-response', '읽음 응답을 확인할 수 없습니다.')
        this.publish({ items: this.state.items?.map(item => item.id === id ? updated : item) })
      }
      return true
    } catch (error) {
      if (request.signal.aborted) return false
      if (isAuthError(error)) this.stop(true)
      else {
        rereadList = true
        const missing = error instanceof ApiError && (error.kind === 'not-found' || error.kind === 'forbidden')
        this.publish({ writeError: { id, message: missing
          ? '이 알림을 읽음 처리할 수 없습니다. 최신 목록을 확인해 주세요.'
          : '읽음 처리 결과를 확인하지 못했습니다. 최신 상태를 다시 확인합니다.' } })
      }
      return false
    } finally {
      if (this.write === request) {
        this.write = undefined
        this.publish({ writing: false })
        void this.read('count')
        if (rereadList) void this.read('list')
      }
    }
  }
}
