import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, Session, toNotificationView, ApiError, api
before(async () => {
  vite = await createServer({ configFile: false, envDir: false, server: { middlewareMode: true, ws: false, hmr: false, watch: null },
    define: { 'import.meta.env.VITE_API_BASE_URL': '""' }, optimizeDeps: { noDiscovery: true, include: [] } })
  const load = name => vite.ssrLoadModule('/src/' + name + '.ts')
  Session = (await load('services/notificationSession')).NotificationSession
  toNotificationView = (await load('utils/activityApiAdapters')).toNotificationView
  ApiError = (await load('services/apiClient')).ApiError
  api = (await load('services/notifications')).notificationsApi
})
after(() => vite?.close())

const item = (id = 8, extra = {}) => ({
  notificationId: id, type: 'HANDOVER_READY', message: '전달 상태가 바뀌었어요', isRead: false,
  createdAt: '2026-12-04T16:00:00.123456', link: { kind: 'HANDOVER', id: 7 }, ...extra,
})
const settle = () => new Promise(resolve => setImmediate(resolve))
const mock = (overrides = {}) => ({
  list: async () => [item()],
  getUnreadCount: async () => ({ unreadCount: 1 }),
  markRead: async id => item(id, { isRead: true }),
  markAllRead: async () => ({ updatedCount: 1 }),
  ...overrides,
})

test('알림 변환은 서버 문구·시간·대상 ID를 보존하고 외부 또는 알 수 없는 링크를 무시한다', () => {
  const foo = toNotificationView(item(12, { message: '<script>예시</script>', type: 'NEW_EVENT' }))
  assert.deepEqual(foo, {
    id: '12', type: 'NEW_EVENT', message: '<script>예시</script>', isRead: false, createdAt: '2026-12-04T16:00:00.123456+09:00',
    link: { kind: 'HANDOVER', id: '7', href: '/handover/7' },
  })
  for (const [kind, id, path] of [['CLAIM', 9, '/my?tab=claims&notificationTarget=9'], ['FOUND_ITEM', 4, '/my?tab=found&notificationTarget=4']]) {
    assert.deepEqual(toNotificationView(item(3, { link: { kind, id } })).link, { kind, id: String(id), href: path })
  }
  for (const link of [null, { kind: 'toString', id: 3 }, { kind: 'HANDOVER', id: '//example.test' }]) {
    assert.equal(toNotificationView(item(3, { link })).link, null)
  }
})

test('네 알림 요청은 공통 세션 쿠키와 실제 알림 ID를 사용한다', async t => {
  const requests = []
  t.mock.method(globalThis, 'fetch', (path, init) => {
    requests.push([init.method, path, init.credentials])
    return Response.json({ success: true, data: {} })
  })
  await api.list(); await api.getUnreadCount(); await api.markRead(12); await api.markAllRead()
  assert.deepEqual(requests, [
    ['GET', '/api/me/notifications', 'include'], ['GET', '/api/me/notifications/unread-count', 'include'],
    ['PATCH', '/api/me/notifications/12/read', 'include'], ['PATCH', '/api/me/notifications/read-all', 'include'],
  ])
})

test('두 알림 UI가 읽는 최근 목록 30건, 서버 순서, 전체 읽지 않은 35건을 따로 보존한다', async t => {
  let lists = 0
  const items = Array.from({ length: 30 }, (_, i) => item(35 - i))
  const session = new Session(mock({ list: async () => { lists++; return items }, getUnreadCount: async () => ({ unreadCount: 35 }) }))
  t.after(session.start(true))
  t.after(session.observeList())
  t.after(session.observeList())
  await settle()
  assert.equal(lists, 1)
  assert.equal(session.snapshot().unread, 35)
  assert.deepEqual(session.snapshot().items.map(row => row.id), items.map(row => String(row.notificationId)))
})

test('느린 30초 폴링은 중첩되지 않으며 개수가 같아도 전달을 발견한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const pending = Promise.withResolvers()
  let reads = 0, lists = 0, discovery = 0
  const session = new Session(mock({
    getUnreadCount: () => { reads++; return pending.promise },
    list: async () => { lists++; return [] },
  }), () => discovery++)
  session.start(true)()
  t.after(session.start(true))
  await settle()
  session.refresh()
  t.mock.timers.tick(60000)
  assert.equal(reads, 1)
  pending.resolve({ unreadCount: 2 })
  await settle()
  t.mock.timers.tick(29999)
  assert.equal(reads, 1)
  t.mock.timers.tick(1)
  await settle()
  assert.deepEqual([reads, lists, discovery], [2, 0, 2])
  session.setVisible(false)
  t.mock.timers.tick(65000)
  assert.equal(reads, 2)
  session.setVisible(true)
  await settle()
  assert.equal(reads, 3)
})

test('조회 오류는 마지막 정상 개수를 유지하며 정상 0건과 구분한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  let count = null
  const session = new Session(mock({ getUnreadCount: async () => {
    if (count === null) throw new ApiError('server-error', 'offline')
    return { unreadCount: count }
  } }))
  t.after(session.start(true))
  await settle()
  assert.equal(session.snapshot().unread, undefined)
  assert.equal(session.snapshot().countFailed, true)
  count = 4; t.mock.timers.tick(30000); await settle()
  assert.equal(session.snapshot().unread, 4)
  count = null; t.mock.timers.tick(30000); await settle()
  assert.equal(session.snapshot().unread, 4)
  assert.equal(session.snapshot().countFailed, true)
  count = 0; t.mock.timers.tick(30000); await settle()
  assert.equal(session.snapshot().unread, 0)
  assert.equal(session.snapshot().countFailed, false)
})

test('패널 재시도는 목록과 개수의 오류를 각 응답이 복구될 때 해제한다', async t => {
  const countRetry = Promise.withResolvers()
  const listRetry = Promise.withResolvers()
  const offline = async () => { throw new ApiError('server-error', 'offline') }
  const api = mock({ getUnreadCount: offline, list: offline })
  const session = new Session(api)
  t.after(session.start(true))
  t.after(session.observeList())
  await settle()
  assert.equal(session.snapshot().countFailed, true)
  assert.equal(session.snapshot().listFailed, true)

  const count = t.mock.method(api, 'getUnreadCount', () => countRetry.promise)
  const list = t.mock.method(api, 'list', () => listRetry.promise)
  session.refresh()
  session.refresh()
  assert.equal(count.mock.callCount(), 1)
  assert.equal(list.mock.callCount(), 1)

  listRetry.resolve([item(12)])
  await settle()
  assert.equal(session.snapshot().listFailed, false)
  assert.equal(session.snapshot().items[0].id, '12')
  assert.equal(session.snapshot().countFailed, true)
  countRetry.resolve({ unreadCount: 1 })
  await settle()
  assert.equal(session.snapshot().countFailed, false)
  assert.equal(session.snapshot().unread, 1)
})

test('개별 읽음 요청은 한 번 보내고 먼저 시작한 GET으로 읽음과 개수를 되돌리지 않는다', async t => {
  const count = Promise.withResolvers(), list = Promise.withResolvers(), write = Promise.withResolvers()
  let oldCount = 0, oldList = 0, writes = 0, oldSignal
  const session = new Session(mock({
    getUnreadCount: signal => {
      oldCount++
      if (oldCount === 2) { oldSignal = signal; return count.promise }
      return Promise.resolve({ unreadCount: oldCount === 1 ? 2 : 1 })
    },
    list: async () => {
      oldList++
      if (oldList === 2) return list.promise
      return [item(8, { isRead: oldList > 2 })]
    },
    markRead: () => { writes++; return write.promise },
  }))
  t.after(session.start(true))
  t.after(session.observeList())
  await settle()
  session.refresh()
  const target = session.snapshot().items[0]
  const operation = session.markRead(target)
  assert.equal(await session.markRead(target), false)
  assert.equal(oldSignal.aborted, true)
  write.resolve(item(8, { isRead: true }))
  assert.equal(await operation, true)
  count.resolve({ unreadCount: 90 }); list.resolve([item()])
  await settle()
  assert.deepEqual([writes, session.snapshot().unread, session.snapshot().items[0].isRead], [1, 1, true])
  assert.equal(await session.markRead(target), true)
  assert.equal(writes, 1)
})

test('모두 읽음은 updatedCount를 보존하고 새로 생성된 서버 알림을 읽지 않은 상태로 표시한다', async t => {
  let changed = false
  const session = new Session(mock({
    getUnreadCount: async () => ({ unreadCount: changed ? 1 : 35 }),
    markAllRead: async () => { changed = true; return { updatedCount: 35 } },
    list: async () => changed ? [item(36), item(35, { isRead: true })] : [item(35)],
  }))
  t.after(session.start(true)); t.after(session.observeList()); await settle()
  assert.equal(await session.markAll(), true)
  await settle()
  const state = session.snapshot()
  assert.deepEqual([state.updatedCount, state.unread, state.items[0].id, state.items[0].isRead], [35, 1, '36', false])
})

test('개별 읽음 중 생긴 알림을 목록과 전체 건수에 함께 반영한다', async t => {
  let written = false
  const session = new Session(mock({
    getUnreadCount: async () => ({ unreadCount: 1 }),
    list: async () => written ? [item(9), item(8, { isRead: true })] : [item(8)],
    markRead: async () => {
      written = true
      return item(8, { isRead: true })
    },
  }))
  t.after(session.start(true))
  t.after(session.observeList())
  await settle()
  assert.equal(await session.markRead(session.snapshot().items[0]), true)
  await settle()
  assert.equal(session.snapshot().unread, 1)
  assert.deepEqual(session.snapshot().items.map(({ id, isRead }) => [id, isRead]), [['9', false], ['8', true]])
})

test('읽음 응답이 유실되면 GET으로 확인하고 같은 PATCH를 다시 보내지 않는다', async t => {
  let written = 0
  const session = new Session(mock({
    markAllRead: async () => { written++; throw new ApiError('network-error', 'lost') },
    list: async () => [item(8, { isRead: written > 0 })],
    getUnreadCount: async () => ({ unreadCount: written ? 0 : 1 }),
  }))
  t.after(session.start(true)); t.after(session.observeList()); await settle()
  assert.equal(await session.markAll(), false)
  await settle()
  assert.equal(written, 1)
  assert.equal(session.snapshot().updatedCount, undefined)
  assert.equal(session.snapshot().items[0].isRead, true)
  assert.equal(session.snapshot().unread, 0)
  assert.ok(session.snapshot().writeError)
})

test('계정 종료 후 늦은 응답을 비우고 접근 권한을 잃으면 개수와 폴링을 제거한다', async t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  for (const kind of ['session-expired', 'forbidden']) {
    let calls = 0
    const session = new Session(mock({ getUnreadCount: async () => {
      if (++calls > 1) throw new ApiError(kind, 'expired')
      return { unreadCount: 6 }
    } }))
    const stop = session.start(true)
    await settle(); session.refresh(); await settle()
    assert.equal(session.snapshot().unavailable, true)
    assert.equal(session.snapshot().unread, undefined)
    t.mock.timers.tick(60000)
    assert.equal(calls, 2)
    stop()
  }
  const old = Promise.withResolvers()
  const session = new Session(mock({ list: () => old.promise }))
  const stop = session.start(true)
  const detach = session.observeList()
  await settle()
  stop(); detach(); old.resolve([item()])
  await settle()
  assert.equal(session.snapshot().items, undefined)
})
