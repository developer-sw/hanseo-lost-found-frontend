import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { JSDOM } from 'jsdom'
import { act, createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { createServer } from 'vite'

const claimsPath = '/api/me/claims'
const summaryPath = '/api/me/summary'
const cancelPath = '/api/claims/31/cancel'
const dialogSelector = '.my-activity-confirm'

const response = (data) => Response.json({ success: true, data })
const conflict = () => Response.json({ success: false, code: 'CLAIM_NOT_PENDING', message: '상태가 바뀌었습니다.' }, { status: 409 })
const unavailable = () => Response.json({ success: false, code: 'INTERNAL_ERROR' }, { status: 503 })
const summary = (claimCount) => ({ claimCount, lostItemCount: 0, foundItemCount: 0, activeHandoverId: null })
const claim = (status, name = '가상 이어폰') => ({
  claimId: 31, status, requestedAt: '2026-12-01T10:00:00+09:00',
  foundItem: { foundItemId: 23, itemName: name, imageUrl: null },
  handoverId: ['APPROVED', 'COMPLETED'].includes(status) ? 49 : null,
})

let runtime, App, session

before(async () => {
  runtime = await createServer({
    configFile: false, envDir: false, optimizeDeps: { noDiscovery: true, include: [] },
    define: { 'import.meta.env.VITE_DATA_MODE': '"api"', 'import.meta.env.VITE_API_BASE_URL': '""' },
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  })
  ;[{ App }, session] = await Promise.all([
    runtime.ssrLoadModule('/src/app/App.tsx'),
    runtime.ssrLoadModule('/src/services/session.ts'),
  ])
})
after(async () => runtime?.close())

async function mount(t) {
  const dom = new JSDOM('<div id="root"></div>', { url: 'http://localhost/my?tab=claims', pretendToBeVisual: true })
  const { window } = dom
  const { document } = window
  const dialogPrototype = window.HTMLDialogElement.prototype
  dialogPrototype.showModal ??= function () { this.setAttribute('open', '') }
  dialogPrototype.close ??= function () {
    this.open = false
    this.dispatchEvent(new window.Event('close'))
  }
  const globals = {
    window, document, HTMLElement: window.HTMLElement,
    requestAnimationFrame: window.requestAnimationFrame.bind(window), IS_REACT_ACT_ENVIRONMENT: true,
  }
  const previous = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]))
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { configurable: true, value })
  const root = createRoot(document.getElementById('root'))
  t.after(async () => {
    await act(() => root.unmount())
    window.close()
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else delete globalThis[key]
    }
  })

  const history = []
  const api = {
    student: { loginId: '10000001', name: '가상 학생 A', role: 'STUDENT', department: '가상 학과' },
    claims: () => response([claim('PENDING')]),
    summary: () => response(summary(1)),
    cancel: conflict,
  }
  t.mock.method(globalThis, 'fetch', (path, options) => {
    history.push({ path, ...options })
    switch (path) {
      case '/api/auth/me': return response(api.student)
      case '/api/auth/logout': return response(null)
      case '/api/me/handovers': return response([])
      case '/api/me/notifications/unread-count': return response({ unreadCount: 0 })
      case claimsPath: return api.claims()
      case summaryPath: return api.summary()
      case cancelPath: return api.cancel()
      default: throw new Error('Unexpected request ' + path)
    }
  })
  // Native Escape defaults to closing the dialog after an uncancelled cancel event.
  const escape = async () => act(() => {
    const dialog = document.querySelector(dialogSelector)
    if (dialog.dispatchEvent(new window.Event('cancel', { cancelable: true }))) dialog.close()
  })
  const button = (name, scope = document) => [...scope.querySelectorAll('button')].find(item => item.textContent.trim() === name)
  const click = async (name, scope) => {
    const target = button(name, scope)
    assert.ok(target, 'Missing button ' + name)
    await act(() => target.click())
  }
  const status = () => document.querySelector('.my-list-card__status')?.dataset.status
  const count = () => document.querySelector('.my-activity__stat:last-child dd')?.textContent
  const requests = (path) => history.filter(request => request.path === path)
  await act(() => session.restoreSession())
  await act(() => root.render(createElement(App)))
  assert.equal(status(), 'PENDING')
  await click('신청 취소')
  assert.equal(document.querySelector(dialogSelector).open, true)
  return { api, window, document, escape, button, click, status, count, requests }
}

test('신청 취소 409를 받으면 안내를 연 채로 목록·집계를 GET하고 실제 전달 ID를 표시한다', async t => {
  const ui = await mount(t)
  const before = [claimsPath, summaryPath].map(path => ui.requests(path).length)
  ui.api.claims = () => response([claim('APPROVED')])
  ui.api.summary = () => response(summary(0))
  await ui.click('신청 취소 확인')
  assert.equal(ui.document.querySelector(dialogSelector).open, true)
  assert.match(ui.document.querySelector(dialogSelector + ' [role=status]').textContent, /최신 신청 목록과 진행 건수를 확인했습니다/)
  assert.equal(ui.status(), 'APPROVED')
  assert.equal(ui.count(), '0건')
  assert.ok(ui.document.querySelector('.my-list-card a[href="/handover/49"]'))
  assert.equal(ui.button('신청 취소'), undefined)
  assert.deepEqual(ui.requests(cancelPath).map(request => request.method), ['PATCH'])
  for (const [index, endpoint] of [claimsPath, summaryPath].entries()) {
    assert.deepEqual(ui.requests(endpoint).slice(before[index]).map(request => request.method), ['GET'])
  }
})

for (const [exit, serverStatus] of [['닫기', 'REJECTED'], ['Escape', 'CANCELLED']]) {
  test(exit + '로 안내를 닫아도 진행 중인 GET을 유지하고 최신 카드를 표시한다', async t => {
    const ui = await mount(t)
    const list = Promise.withResolvers()
    ui.api.claims = () => list.promise
    await ui.click('신청 취소 확인')
    const signal = ui.requests(claimsPath).at(-1).signal
    if (exit === 'Escape') await ui.escape()
    else await ui.click(exit)
    assert.equal(ui.document.querySelector(dialogSelector), null)
    assert.equal(ui.button('신청 취소'), undefined)
    assert.equal(signal.aborted, false)
    await act(() => list.resolve(response([claim(serverStatus)])))
    assert.equal(ui.status(), serverStatus)
    assert.equal(ui.button('신청 취소'), undefined)
    assert.equal(ui.requests(cancelPath).length, 1)
  })
}

test('목록과 집계 중 실패한 조회만 재시도하며 이전 카드와 숫자를 숨긴다', async t => {
  const ui = await mount(t)
  ui.api.claims = unavailable
  ui.api.summary = () => response(summary(2))
  await ui.click('신청 취소 확인')
  assert.match(ui.document.querySelector(dialogSelector).textContent, /최신 신청 목록 확인에 실패/)
  assert.equal(ui.count(), '2건')
  assert.equal(ui.button('신청 취소'), undefined)
  const beforeRetry = [claimsPath, summaryPath].map(path => ui.requests(path).length)
  ui.api.claims = () => response([claim('COMPLETED')])
  await ui.click('다시 시도', ui.document.querySelector(dialogSelector))
  assert.equal(ui.status(), 'COMPLETED')
  assert.match(ui.document.querySelector('.my-list-card a[href="/handover/49"]').textContent, /완료 내역/)
  assert.equal(ui.requests(claimsPath).length, beforeRetry[0] + 1)
  assert.equal(ui.requests(summaryPath).length, beforeRetry[1])
  assert.equal(ui.requests(cancelPath).length, 1)
})

test('집계만 실패하면 최신 카드를 보존하고 성공한 목록을 다시 요청하지 않는다', async t => {
  const ui = await mount(t)
  ui.api.claims = () => response([claim('APPROVED')])
  ui.api.summary = unavailable
  await ui.click('신청 취소 확인')
  assert.match(ui.document.querySelector(dialogSelector).textContent, /최신 진행 건수 확인에 실패/)
  assert.equal(ui.count(), undefined)
  assert.equal(ui.status(), 'APPROVED')
  const beforeRetry = [claimsPath, summaryPath].map(path => ui.requests(path).length)
  ui.api.summary = () => response(summary(0))
  await ui.click('다시 시도', ui.document.querySelector(dialogSelector))
  assert.equal(ui.count(), '0건')
  assert.equal(ui.requests(claimsPath).length, beforeRetry[0])
  assert.equal(ui.requests(summaryPath).length, beforeRetry[1] + 1)
})

test('409 전에 시작한 조회가 늦게 도착해도 최신 상태를 덮어쓰지 못한다', async t => {
  const ui = await mount(t)
  const older = Promise.withResolvers()
  ui.api.claims = () => older.promise
  await act(() => ui.window.dispatchEvent(new ui.window.Event('focus')))
  const previousRequest = ui.requests(claimsPath).at(-1)
  assert.equal(previousRequest.signal.aborted, false)
  ui.api.claims = () => response([claim('APPROVED')])
  await ui.click('신청 취소 확인')
  assert.equal(previousRequest.signal.aborted, true)
  assert.equal(ui.status(), 'APPROVED')
  await act(() => older.resolve(response([claim('PENDING')])))
  assert.equal(ui.status(), 'APPROVED')
  assert.equal(ui.button('신청 취소'), undefined)
})

test('로그아웃 및 계정 변경 뒤 늦게 도착한 목록·집계 응답을 폐기한다', async t => {
  const ui = await mount(t)
  const staleList = Promise.withResolvers()
  const staleSummary = Promise.withResolvers()
  ui.api.claims = () => staleList.promise
  ui.api.summary = () => staleSummary.promise
  await ui.click('신청 취소 확인')
  const staleSignals = [claimsPath, summaryPath].map(path => ui.requests(path).at(-1).signal)
  await act(() => session.logout())
  assert.ok(staleSignals.every(signal => signal.aborted))
  assert.equal(ui.document.querySelector(dialogSelector), null)
  assert.ok(!ui.document.body.textContent.includes('가상 이어폰'))

  ui.api.student = { ...ui.api.student, loginId: '10000002', name: '가상 학생 B' }
  ui.api.claims = () => response([claim('PENDING', '다른 학생 물품')])
  ui.api.summary = () => response(summary(1))
  await act(() => session.restoreSession())
  await act(() => {
    staleList.resolve(response([claim('APPROVED')]))
    staleSummary.resolve(response(summary(8)))
  })
  assert.match(ui.document.querySelector('.my-list-card').textContent, /다른 학생 물품/)
  assert.equal(ui.status(), 'PENDING')
  assert.equal(ui.count(), '1건')
  assert.ok(!ui.document.body.textContent.includes('가상 이어폰'))
})

test('빠른 중복 확정은 PATCH 한 건만 전송하고 서버가 PENDING이면 취소 동작을 복구한다', async t => {
  const ui = await mount(t)
  const mutation = Promise.withResolvers()
  ui.api.cancel = () => mutation.promise
  const confirm = ui.button('신청 취소 확인')
  await act(() => { confirm.click(); confirm.click() })
  assert.equal(ui.requests(cancelPath).length, 1)
  await ui.escape()
  assert.equal(ui.document.querySelector(dialogSelector).open, true)
  await act(() => mutation.resolve(conflict()))
  await ui.click('닫기')
  assert.equal(ui.status(), 'PENDING')
  assert.ok(ui.button('신청 취소'))
  assert.equal(ui.requests(cancelPath).length, 1)
})
