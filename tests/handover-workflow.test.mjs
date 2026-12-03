import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let runtime, services, adapters, utils, Session, ApiError, errorMessage
before(async () => {
  runtime = await createServer({
    configFile: false, envDir: false, optimizeDeps: { noDiscovery: true, include: [] },
    define: { 'import.meta.env.VITE_API_BASE_URL': '""' },
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  })
  const modules = await Promise.all([
    'services/handovers', 'utils/activityApiAdapters', 'utils/handover', 'services/handoverSession',
    'services/apiClient', 'utils/handoverMessages',
  ].map(path => runtime.ssrLoadModule('/src/' + path + '.ts')))
  ;[services, adapters, utils] = modules
  Session = modules[3].HandoverSession
  ApiError = modules[4].ApiError
  errorMessage = modules[5].handoverErrorMessage
})
after(() => runtime?.close())

const time = '2026-11-30T10:00:00'
const until = '2026-11-30T10:30:00'
const payload = {
  handoverId: 41, claimId: 19, status: 'WAITING', myRole: 'OWNER', claimStatus: 'APPROVED', serverNow: time,
  item: { foundItemId: 3, itemName: '우산', categoryId: 9, categoryName: '서버 카테고리', buildingName: '본관', imageUrl: '/uploads/example.jpg', status: 'AWAITING_PICKUP' },
  finderReady: false, ownerReady: false, finderReadyUntil: null, ownerReadyUntil: null, building: null, placeSetAt: null, completedAt: null,
}
const ok = data => Response.json({ success: true, data })
const waiting = () => adapters.toHandoverView(payload)
const done = () => adapters.toHandoverView({ ...payload, status: 'DONE', claimStatus: 'COMPLETED',
  item: { ...payload.item, status: 'CLAIMED' }, completedAt: time })
const settle = () => new Promise(resolve => setImmediate(resolve))
const deferred = () => Promise.withResolvers()
const signal = () => new AbortController().signal
const mockService = (overrides = {}) => ({ listActive: async () => [waiting()], getById: async () => waiting(), ...overrides })

test('전달 업무 다섯 API는 세션 쿠키와 서버 ID·역할·한국 시간을 사용한다', async t => {
  const requests = []
  t.mock.method(globalThis, 'fetch', (url, init) => {
    assert.equal(init.credentials, 'include')
    requests.push([init.method, url, init.body && JSON.parse(init.body)])
    return ok(url === '/api/me/handovers' ? [payload] : payload)
  })
  const api = services.handoverService
  const [result] = await api.listActive(signal())
  assert.equal(result.handover.handoverId, '41')
  assert.equal(result.role, 'owner')
  assert.equal(result.serverNow, time + '+09:00')
  assert.equal(result.handover.item.categoryName, '서버 카테고리')
  assert.equal(result.handover.item.image, '/uploads/example.jpg')
  await api.getById('41', signal())
  await api.setReady('41', { type: 'building', buildingId: '7' }, signal())
  await api.resetPlace('41', signal())
  await api.complete('41', signal())
  assert.deepEqual(requests, [
    ['GET', '/api/me/handovers', undefined], ['GET', '/api/handovers/41', undefined],
    ['POST', '/api/handovers/41/ready', { buildingId: 7 }], ['POST', '/api/handovers/41/reset', {}],
    ['POST', '/api/handovers/41/receive', {}],
  ])
  await assert.rejects(api.getById('demo', signal()))
  await assert.rejects(api.getById('42', signal()), e => e.kind === 'invalid-response')
})

test('WALK_GRAPH는 서버 역할별 초를 올림하고 STRAIGHT_LINE의 null 시간을 보존한다', () => {
  const place = { buildingId: 7, name: '추천 건물', method: 'WALK_GRAPH', myWalkSeconds: 125, otherWalkSeconds: 241 }
  const record = building => adapters.toHandoverView({ ...payload, building }).handover
  assert.deepEqual([record(place).building.myWalkMinutes, record(place).building.otherWalkMinutes], [3, 5])
  const straight = record({ ...place, method: 'STRAIGHT_LINE', myWalkSeconds: null, otherWalkSeconds: null }).building
  assert.deepEqual([straight.method, straight.myWalkMinutes, straight.otherWalkMinutes], ['STRAIGHT_LINE', null, null])
  assert.equal(record(null).building, null)
})

test('GPS 범위와 양의 정수 건물 ID를 검증하고 서버가 선택을 허용한 건물만 제공한다', async t => {
  for (const [latitude, longitude] of [[91, 0], [0, -181], [NaN, 40]]) {
    assert.throws(() => adapters.toHandoverReadyRequest({ type: 'gps', latitude, longitude }))
  }
  assert.deepEqual(adapters.toHandoverReadyRequest({ type: 'gps', latitude: -90, longitude: 180 }), { lat: -90, lng: 180 })
  for (const id of ['0', '3.2', '', 'x']) assert.throws(() => adapters.toHandoverReadyRequest({ type: 'building', buildingId: id }))
  t.mock.method(globalThis, 'fetch', url => { assert.equal(url, '/api/buildings')
    return ok([{ buildingId: 54, name: '본관', demoSelectable: true }, { buildingId: 5, name: '기타', demoSelectable: false }]) })
  assert.deepEqual(await services.readSelectableBuildings(signal()), [{ id: '54', name: '본관' }])
})

test('서버 시각·ready 플래그·현재 역할을 함께 사용하고 장소 없이도 주인만 수령완료할 수 있다', () => {
  const now = Date.parse(time + '+09:00'), deadline = until + '+09:00'
  assert.equal(utils.getHandoverReadiness(deadline, now, true).remainingSeconds, 1800)
  assert.equal(utils.getHandoverReadiness(deadline, now, false).status, 'waiting')
  assert.equal(utils.getHandoverReadiness(deadline, now + 1800000, false).status, 'expired')
  const view = waiting()
  assert.deepEqual(utils.getHandoverActions(view, now), { ready: true, reset: false, complete: true })
  view.handover.ownerReadyUntil = deadline
  view.handover.ownerReady = true
  assert.deepEqual(utils.getHandoverActions(view, now), { ready: false, reset: true, complete: true })
  view.role = 'finder'
  assert.deepEqual(utils.getHandoverActions(view, now), { ready: true, reset: false, complete: false })
  view.handover.status = 'PLACE_SET'
  assert.deepEqual(utils.getHandoverActions(view, now + 3600000), { ready: false, reset: true, complete: false })
  assert.deepEqual(utils.getHandoverActions(done(), now), { ready: false, reset: false, complete: false })
})

test('StrictMode 재시작·중복 목록·포커스에서도 진행 중 GET은 한 번만 실행한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = deferred()
  let reads = 0, lists = 0
  const session = new Session(mockService({
    listActive: async () => { lists++; return [waiting(), waiting()] },
    getById: () => { reads++; return pending.promise },
  }))
  session.start('41')()
  const stop = session.start('41'); t.after(stop)
  await settle()
  assert.equal(lists, 1); assert.deepEqual(session.getSnapshot().activeIds, ['41'])
  session.refresh(); t.mock.timers.tick(15000); await settle(); assert.equal(reads, 1)
  pending.resolve(waiting()); await settle()
  t.mock.timers.tick(4999); await settle(); assert.equal(reads, 1)
  t.mock.timers.tick(1); await settle(); assert.equal(reads, 2)
  session.setVisible(false); t.mock.timers.tick(20000); await settle(); assert.equal(reads, 2)
  session.setVisible(true); await settle(); assert.equal(reads, 3)
})

test('빈 목록은 상세를 폴링하지 않고 재발견한 여러 전달은 물품과 ID별로 구분한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const second = adapters.toHandoverView({ ...payload, handoverId: 78, item: { ...payload.item, foundItemId: 87 } })
  const sameItem = adapters.toHandoverView({ ...payload, handoverId: 91 })
  let list = [], reads = []
  const session = new Session(mockService({ listActive: async () => list, getById: async id => {
    reads.push(id); return id === '78' ? second : waiting()
  } }))
  t.after(session.start()); await settle(); t.mock.timers.tick(15000); await settle(); assert.deepEqual(reads, [])
  list = [waiting(), second, sameItem]; session.refresh(); await settle()
  assert.deepEqual(session.getSnapshot().activeIds, ['41', '78']); assert.deepEqual(reads, ['41', '78'])
})

test('최초 조회 오류는 명시적으로 재시도하고 이후 통신 오류는 마지막 상태를 유지하며 자동 복구한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let fail = true
  const session = new Session(mockService({ listActive: async () => [], getById: async () => {
    if (fail) throw new Error('offline')
    return waiting()
  } }))
  t.after(session.start('41')); await settle()
  assert.equal(session.getSnapshot().entries['41'].state.status, 'error')
  fail = false; await session.read('41'); fail = true; t.mock.timers.tick(5000); await settle()
  let row = session.getSnapshot().entries['41']
  assert.equal(row.stale, true); assert.equal(row.state.snapshot.handover.item.id, '3')
  assert.equal(await session.mutate('41', 'complete'), false)
  fail = false; t.mock.timers.tick(5000); await settle(); row = session.getSnapshot().entries['41']
  assert.equal(row.stale, false); assert.equal(row.state.status, 'ready')
})

test('변경 전 지연된 GET과 중복 receive를 무효화하고 DONE 확인 후 상세 폴링을 끝낸다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const delayed = deferred(), receipt = deferred()
  let reads = 0, posts = 0, oldSignal
  const session = new Session(mockService({
    getById: (_id, signal) => { reads++; oldSignal = signal; return reads === 1 ? delayed.promise : Promise.resolve(waiting()) },
    complete: () => { posts++; return receipt.promise },
  }))
  t.after(session.start('41')); await settle()
  const first = session.mutate('41', 'complete')
  assert.equal(oldSignal.aborted, true); assert.equal(await session.mutate('41', 'complete'), false)
  receipt.resolve(done()); assert.equal(await first, true); delayed.resolve(waiting()); await settle()
  assert.equal(session.getSnapshot().entries['41'].state.snapshot.handover.status, 'DONE')
  assert.deepEqual(session.getSnapshot().activeIds, [])
  session.refresh(); t.mock.timers.tick(15000); await settle()
  assert.equal(reads, 1); assert.equal(posts, 1); assert.deepEqual(session.getSnapshot().activeIds, [])
})

test('응답이 유실된 변경 요청은 GET으로만 복원하고 서버 충돌 코드를 구분한다', async t => {
  let latest = waiting(), reads = 0, posts = 0
  const session = new Session(mockService({
    getById: async () => { reads++; return latest },
    complete: async () => { posts++; latest = done(); throw new ApiError('network-error', 'offline') },
  }))
  t.after(session.start('41')); await settle()
  const before = reads; assert.equal(await session.mutate('41', 'complete'), false); await settle()
  assert.equal(posts, 1); assert.equal(reads, before + 1)
  assert.equal(session.getSnapshot().entries['41'].state.snapshot.handover.status, 'DONE')
  for (const [code, text] of [['HANDOVER_ALREADY_READY', '이미 이동 가능'], ['HANDOVER_PLACE_SET', '장소가 정해'], ['HANDOVER_DONE', '수령이 완료']]) {
    assert.ok(errorMessage({ status: 'conflict', code }).includes(text))
  }
})

test('권한 상실·404는 마지막 정상 스냅샷을 지우고 로그아웃 후 늦은 응답도 폐기한다', async () => {
  for (const kind of ['forbidden', 'not-found', 'session-expired']) {
    let failure = false
    const session = new Session(mockService({ getById: async () => {
      if (failure) throw new ApiError(kind, '접근 불가')
      return waiting()
    } }))
    const stop = session.start('41')
    try {
      await settle(); failure = true; await session.read('41')
      assert.equal(session.getSnapshot().entries['41'].state.snapshot, undefined)
      assert.deepEqual(session.getSnapshot().activeIds, [])
    } finally { stop() }
  }
  const pending = deferred()
  const old = new Session(mockService({ getById: () => pending.promise }))
  const stop = old.start('41'); await settle(); stop(); pending.resolve(waiting()); await settle()
  assert.deepEqual(old.getSnapshot().entries, {})
})

test('서버 만료 시각에 5초보다 먼저 재조회하고 PLACE_SET의 장소를 보존한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const building = { buildingId: 3, name: '약속 건물', method: 'STRAIGHT_LINE', myWalkSeconds: null, otherWalkSeconds: null }
  const before = { ...payload, status: 'PLACE_SET', building, ownerReady: true, ownerReadyUntil: time + '.800' }
  const afterExpiry = { ...before, serverNow: '2026-11-30T10:00:01', ownerReady: false }
  let reads = 0
  const session = new Session(mockService({ listActive: async () => [], getById: async () =>
    adapters.toHandoverView(++reads === 1 ? before : afterExpiry) }))
  t.after(session.start('41')); await settle()
  t.mock.timers.tick(900); await settle()
  assert.equal(reads, 2)
  const { handover } = session.getSnapshot().entries['41'].state.snapshot
  assert.equal(handover.ownerReady, false)
  assert.equal(handover.building.name, building.name)
  assert.equal(handover.status, 'PLACE_SET')
})

test('본인 이동 가능 해제 확인 중 장소가 확정되면 이전 의도로 양측 상태를 초기화하지 않는다', async t => {
  const view = waiting()
  view.handover.status = 'PLACE_SET'
  let resets = 0
  const session = new Session(mockService({ getById: async () => view, resetPlace: async () => { resets++; return waiting() } }))
  t.after(session.start('41')); await settle()
  assert.equal(await session.mutate('41', 'reset', undefined, 'WAITING'), false)
  assert.equal(resets, 0)
  assert.equal(await session.mutate('41', 'reset', undefined, 'PLACE_SET'), true)
  assert.equal(resets, 1)
})

test('목록에서 사라진 전달은 마지막 상세 조회가 실패해도 완료를 확인한 뒤 조회를 멈춘다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let listed = true
  let offline = false
  let reads = 0
  const session = new Session(mockService({
    listActive: async () => listed ? [waiting()] : [],
    getById: async () => {
      reads++
      if (offline) throw new Error('offline')
      return listed ? waiting() : done()
    },
  }))
  t.after(session.start())
  await settle()
  listed = false
  offline = true
  session.refresh()
  await settle()
  assert.deepEqual(session.getSnapshot().activeIds, [])
  assert.equal(session.getSnapshot().completedId, undefined)
  offline = false
  t.mock.timers.tick(5000)
  await settle()
  assert.equal(session.getSnapshot().completedId, '41')
  const afterCompletion = reads
  session.refresh()
  t.mock.timers.tick(10000)
  await settle()
  assert.equal(reads, afterCompletion)
})

test('최초 상세 오류 뒤 늦게 도착한 유효한 목록 스냅샷으로 표시와 상세 조회를 복원한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const list = deferred()
  let online = false
  const session = new Session(mockService({
    listActive: () => list.promise,
    getById: async () => {
      if (!online) throw new Error('offline')
      return waiting()
    },
  }))
  t.after(session.start('41'))
  await settle()
  assert.equal(session.getSnapshot().entries['41'].state.status, 'error')
  list.resolve([waiting()])
  await settle()
  const cached = session.getSnapshot().entries['41']
  assert.equal(cached.state.status, 'ready')
  assert.equal(cached.stale, true)
  online = true
  t.mock.timers.tick(5000)
  await settle()
  assert.equal(session.getSnapshot().entries['41'].stale, false)
})

test('응답이 유실된 ready의 오류는 GET 복구 즉시 해제하고 다음 정상 조회에서 복구 안내도 정리한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const reconciliation = deferred()
  const ready = adapters.toHandoverView({ ...payload, ownerReady: true, ownerReadyUntil: until })
  let reads = 0
  const session = new Session(mockService({
    getById: async () => {
      reads++
      if (reads === 1) return waiting()
      if (reads === 2) return reconciliation.promise
      return ready
    },
    setReady: async () => { throw new ApiError('network-error', 'offline') },
  }))
  t.after(session.start('41'))
  await settle()
  const entry = () => session.getSnapshot().entries['41']
  assert.equal(await session.mutate('41', 'ready', { type: 'building', buildingId: '7' }), false)
  assert.equal(entry().mutationCheck, 'pending')
  assert.ok(entry().message)
  reconciliation.resolve(ready)
  await settle()
  assert.equal(entry().mutationCheck, 'refreshed')
  assert.equal(entry().message, undefined)
  assert.equal(entry().state.snapshot.handover.ownerReady, true)
  t.mock.timers.tick(5000)
  await settle()
  assert.equal(entry().mutationCheck, undefined)
})
