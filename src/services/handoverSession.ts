import type { HandoverAction, HandoverFailure, HandoverReadyInput, HandoverService, HandoverSnapshot, HandoverStatus, HandoverViewState } from '../types/handover'
import { getHandoverActions, HANDOVER_POLL_INTERVAL_MS } from '../utils/handover'
import { handoverErrorMessage, handoverFailure } from '../utils/handoverMessages'
import { ApiError } from './apiClient'
import { requestHandoverLocation } from './handoverLocation'
import { handoverService } from './handovers'

interface Entry {
  state: HandoverViewState
  clockOffsetMs: number
  stale: boolean
  busy: HandoverAction | null
  message?: string
  mutationCheck?: 'pending' | 'refreshed'
}

interface Work {
  read?: AbortController
  write?: AbortController
  location?: AbortController
  timer?: ReturnType<typeof setTimeout>
}

interface SessionView {
  activeIds: readonly string[]
  entries: Readonly<Record<string, Entry>>
  listStatus: 'loading' | 'ready' | 'error'
  activityRevision: number
  completedId?: string
}

const initialView: SessionView = { activeIds: [], entries: {}, listStatus: 'loading', activityRevision: 0 }
const initialEntry: Entry = { state: { status: 'loading' }, clockOffsetMs: 0, busy: null, stale: false }

function denied(failure: HandoverFailure) {
  return ['expired', 'sign-in-required', 'forbidden', 'not-found'].includes(failure.status)
}

/** One instance per verified student. Both layouts observe the same stream for each ID. */
export class HandoverSession {
  private view = initialView
  private listeners = new Set<() => void>()
  private work = new Map<string, Work>()
  private pendingFinalReads = new Set<string>()
  private listRequest?: AbortController
  private running = false
  private visible = true
  private detailId?: string
  private listed = false
  private service: HandoverService

  constructor(service: HandoverService = handoverService) {
    this.service = service
  }

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }
  getSnapshot = () => this.view

  private update(changes: Partial<SessionView>) {
    this.view = { ...this.view, ...changes }
    this.listeners.forEach(listener => listener())
  }

  private entry(id: string, changes: Partial<Entry>, sessionChanges: Partial<SessionView> = {}) {
    this.update({ ...sessionChanges, entries: { ...this.view.entries, [id]: { ...(this.view.entries[id] ?? initialEntry), ...changes } } })
  }

  start(detailId?: string, visible = true) {
    this.running = true
    this.visible = visible
    this.detailId = detailId
    // StrictMode can dispose the first mount before any network work begins.
    const lifetime = new AbortController()
    queueMicrotask(() => { if (!lifetime.signal.aborted) this.refresh() })
    return () => { lifetime.abort(); this.stop() }
  }

  private stop() {
    this.running = false
    this.listRequest?.abort()
    this.listRequest = undefined
    for (const work of this.work.values()) {
      clearTimeout(work.timer)
      work.read?.abort()
      work.write?.abort()
    }
    this.work.clear()
    this.pendingFinalReads.clear()
    this.listed = false
    this.update({ ...initialView, completedId: undefined })
  }

  setVisible(visible: boolean) {
    this.visible = visible
    if (visible) {
      this.refresh()
      return
    }
    this.listRequest?.abort()
    this.listRequest = undefined
    for (const work of this.work.values()) {
      clearTimeout(work.timer)
      work.read?.abort()
      work.read = undefined
      work.location?.abort()
    }
  }

  refresh = () => {
    if (!this.running || !this.visible) return
    this.refreshActiveList()
    const ids = new Set([...this.view.activeIds, ...this.pendingFinalReads])
    if (this.detailId) ids.add(this.detailId)
    for (const id of ids) void this.read(id)
  }

  refreshActiveList = () => {
    if (this.running && this.visible) void this.discover()
  }

  pageChanged() {
    for (const work of this.work.values()) work.location?.abort()
    this.refresh()
  }

  private forId(id: string) {
    let work = this.work.get(id)
    if (!work) { work = {}; this.work.set(id, work) }
    return work
  }

  private async discover() {
    if (this.listRequest) return
    const request = new AbortController()
    this.listRequest = request
    try {
      const snapshots = await this.service.listActive(request.signal)
      if (request.signal.aborted) return
      const ids = new Set<string>()
      const items = new Set<string>()
      const detailReads = new Set<string>()
      for (const snapshot of snapshots) {
        const { handoverId: id, item, status } = snapshot.handover
        const current = this.view.entries[id]?.state
        if (status === 'DONE' || ids.has(id) || items.has(item.id)
          || (current?.status === 'ready' && current.snapshot.handover.status === 'DONE')
          || (current && current.status !== 'ready' && current.status !== 'loading' && denied(current))) continue
        ids.add(id)
        items.add(item.id)
        this.pendingFinalReads.delete(id)
        // A delayed list never overwrites a detail or mutation response.
        if (!current || current.status === 'loading') this.accept(id, snapshot)
        else if (current.status !== 'ready') {
          this.accept(id, snapshot, true)
          detailReads.add(id)
        }
      }

      const previous = this.view.activeIds
      const activeIds = [...ids]
      const changed = this.listed && (previous.length !== ids.size || previous.some(id => !ids.has(id)))
      this.listed = true
      this.update({ activeIds, listStatus: 'ready', activityRevision: this.view.activityRevision + Number(changed) })
      for (const id of ids) {
        if (!previous.includes(id) && id !== this.detailId) detailReads.add(id)
      }
      // A completion on the other device can disappear from the list before our next detail poll.
      for (const id of previous) {
        if (!ids.has(id)) {
          this.pendingFinalReads.add(id)
          detailReads.add(id)
        }
      }
      for (const id of detailReads) void this.read(id)
    } catch (error) {
      if (request.signal.aborted) return
      const failure = handoverFailure(error)
      if (denied(failure)) {
        this.stop()
        if (this.detailId) this.entry(this.detailId, { state: failure })
      } else this.update({ listStatus: 'error' })
    } finally {
      if (this.listRequest === request) this.listRequest = undefined
    }
  }

  private accept(id: string, snapshot: HandoverSnapshot, stale = false) {
    const previous = this.view.entries[id]?.state
    const recovered = this.view.entries[id]?.mutationCheck === 'pending'
    const done = snapshot.handover.status === 'DONE'
    if (done) this.pendingFinalReads.delete(id)
    const justCompleted = done && previous?.status === 'ready' && previous.snapshot.handover.status !== 'DONE'
    this.entry(id, {
      state: { status: 'ready', snapshot },
      clockOffsetMs: Date.parse(snapshot.serverNow) - performance.now(),
      stale,
      mutationCheck: recovered ? 'refreshed' : undefined,
      ...(recovered && { message: undefined }),
    }, justCompleted ? {
      activeIds: this.view.activeIds.filter(activeId => activeId !== id),
      completedId: id,
      activityRevision: this.view.activityRevision + 1,
    } : {})
  }

  private revoke(id: string, failure: HandoverFailure) {
    this.pendingFinalReads.delete(id)
    if (failure.status === 'expired' || failure.status === 'sign-in-required') this.stop()
    this.entry(id, { ...initialEntry, state: failure, message: undefined, mutationCheck: undefined }, {
      activeIds: this.view.activeIds.filter(active => active !== id),
      completedId: this.view.completedId === id ? undefined : this.view.completedId,
    })
  }

  private schedule(id: string, work: Work) {
    clearTimeout(work.timer)
    const entry = this.view.entries[id]
    if (!this.running || !this.visible || work.read || work.write || entry?.state.status !== 'ready'
      || entry.state.snapshot.handover.status === 'DONE'
      || (id !== this.detailId && !this.view.activeIds.includes(id) && !this.pendingFinalReads.has(id))) return
    const record = entry.state.snapshot.handover
    const now = performance.now() + entry.clockOffsetMs
    let delay = HANDOVER_POLL_INTERVAL_MS
    // Reconcile at the first live deadline, even when the panel is collapsed.
    for (const until of [record.finderReady && record.finderReadyUntil, record.ownerReady && record.ownerReadyUntil]) {
      const remaining = until ? Date.parse(until) - now : 0
      if (!entry.stale && remaining > 0) delay = Math.min(delay, Math.ceil(remaining))
    }
    work.timer = setTimeout(() => { void this.read(id) }, delay)
  }

  async read(id: string) {
    if (!this.running || !this.visible) return
    const state = this.view.entries[id]?.state
    if (state?.status === 'ready' && state.snapshot.handover.status === 'DONE') return
    if (state && state.status !== 'ready' && state.status !== 'loading' && denied(state)) return
    const work = this.forId(id)
    if (work.read || work.write) return
    const finalRead = this.pendingFinalReads.has(id)
    clearTimeout(work.timer)
    const request = new AbortController()
    work.read = request
    try {
      const snapshot = await this.service.getById(id, request.signal)
      if (!request.signal.aborted) {
        if (finalRead) this.pendingFinalReads.delete(id)
        this.accept(id, snapshot)
      }
    } catch (error) {
      if (request.signal.aborted) return
      const failure = handoverFailure(error)
      if (denied(failure)) this.revoke(id, failure)
      else if (this.view.entries[id]?.state.status === 'ready') this.entry(id, { stale: true })
      else this.entry(id, { state: failure })
    } finally {
      if (!request.signal.aborted && work.read === request) {
        work.read = undefined
        this.schedule(id, work)
      }
    }
  }

  async mutate(id: string, action: HandoverAction, input?: HandoverReadyInput, expectedStatus?: HandoverStatus) {
    const entry = this.view.entries[id]
    const work = this.forId(id)
    if (!this.running || !this.visible || work.write || entry?.state.status !== 'ready' || entry.stale
      || (expectedStatus && entry.state.snapshot.handover.status !== expectedStatus)
      || !getHandoverActions(entry.state.snapshot, performance.now() + entry.clockOffsetMs)[action]) return false

    clearTimeout(work.timer)
    work.read?.abort()
    work.read = undefined
    const request = new AbortController()
    work.write = request
    this.entry(id, { busy: action, message: undefined, mutationCheck: undefined })
    let reconcile = false
    try {
      let snapshot: HandoverSnapshot
      if (action === 'ready') {
        if (!input) {
          work.location = new AbortController()
          const location = await requestHandoverLocation(AbortSignal.any([request.signal, work.location.signal]))
          work.location = undefined
          if (request.signal.aborted) return false
          if (location.status !== 'ready') {
            this.entry(id, { message: handoverErrorMessage(location) })
            return false
          }
          if (!this.visible) return false
          input = location.input
        }
        snapshot = await this.service.setReady(id, input, request.signal)
      } else if (action === 'reset') snapshot = await this.service.resetPlace(id, request.signal)
      else snapshot = await this.service.complete(id, request.signal)
      if (request.signal.aborted) return false
      this.accept(id, snapshot)
      return true
    } catch (error) {
      if (request.signal.aborted) return false
      const failure = handoverFailure(error)
      if (denied(failure)) this.revoke(id, failure)
      else {
        const uncertain = !(error instanceof ApiError) || error.status === undefined || error.status >= 500
          || error.kind === 'invalid-response' || error.kind === 'html-response'
        reconcile = uncertain || failure.status === 'conflict'
        this.entry(id, { stale: reconcile, mutationCheck: uncertain ? 'pending' : undefined, message: uncertain
          ? '요청 결과를 확인하지 못했습니다. 서버에서 처리 상태를 다시 확인합니다.'
          : handoverErrorMessage(failure) })
      }
      return false
    } finally {
      if (work.write === request) work.write = undefined
      if (!request.signal.aborted) {
        this.entry(id, { busy: null })
        if (reconcile) void this.read(id)
        else this.schedule(id, work)
      }
    }
  }
}
