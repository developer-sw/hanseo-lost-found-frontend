import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, routes, service, eligibility
const item = {
  foundItemId: 53, itemName: '테스트 물품', categoryName: '서버 카테고리', buildingName: '테스트 건물',
  locationDetail: '2층', foundAt: '2026-12-02T10:30:00', imageUrl: '/uploads/sample.png', status: 'STORED',
}
const detail = {
  ...item, buildingId: 12, categoryId: 6, description: '설명', createdAt: '2026-12-02T11:30:00',
  isMine: false, myClaimStatus: null, claimEligibility: 'allowed',
}
const ok = data => Response.json({ success: true, data })

before(async () => {
  vite = await createServer({
    cacheDir: 'node_modules/.vite-found-test', configFile: false, envDir: false,
    define: { 'import.meta.env.VITE_API_BASE_URL': '""' },
    optimizeDeps: { noDiscovery: true, include: [] },
    server: { middlewareMode: true, hmr: false, ws: false, watch: null },
  })
  routes = await vite.ssrLoadModule('/src/app/foundItemRoutes.ts')
  service = (await vite.ssrLoadModule('/src/services/foundItems.ts')).readFoundItems
  eligibility = (await vite.ssrLoadModule('/src/utils/claimEligibility.ts')).claimBlockReason
})

after(() => vite?.close())

test('URL 검색 조건을 API 파라미터로 보내고 서버의 페이지 정보를 보존한다', async (t) => {
  const params = new URLSearchParams('q=%20테스트%20&category=6&building=12&page=2&size=3&unrelated=1')
  const query = routes.toFoundSearchQuery(params)
  t.mock.method(globalThis, 'fetch', (path, options) => {
    const url = new URL(path, 'http://localhost')
    assert.equal(url.pathname, '/api/found-items')
    assert.deepEqual(Object.fromEntries(url.searchParams), { keyword: '테스트', categoryId: '6', buildingId: '12', page: '2', size: '3' })
    assert.equal(options.credentials, 'include')
    return ok({ items: [item], page: 2, size: 3, totalCount: 7 })
  })
  const page = await service.list(query, new AbortController().signal)
  assert.deepEqual([page.page, page.size, page.totalCount, page.items.length], [2, 3, 7, 1])
  assert.equal(page.items[0].categoryName, item.categoryName)
  assert.equal(page.items[0].placeLabel, '테스트 건물 2층')
  assert.equal(page.items[0].foundAt, item.foundAt + '+09:00')
  assert.equal(page.items[0].image, '/uploads/sample.png')
  const href = routes.getFoundItemPath('53', { source: 'search', params })
  assert.equal(routes.getFoundItemNavigation(new URL(href, 'http://localhost').searchParams).backHref, routes.foundSearchHref(params))
  assert.deepEqual(routes.toFoundSearchQuery(new URLSearchParams('building=가짜&category=-1&page=2147483648&size=101')), {
    buildingId: undefined, categoryId: undefined, keyword: undefined, page: 0, size: 20,
  })
})

test('빈 목록, 상세의 nullable 필드, 404·서버 오류와 안전한 이미지 경로', async t => {
  const signal = new AbortController().signal
  const fetch = t.mock.method(globalThis, 'fetch', () => ok({ items: [], page: 0, size: 20, totalCount: 0 }))
  assert.deepEqual((await service.list({}, signal)).items, [])
  fetch.mock.mockImplementation(() => ok({ items: [], page: 0, size: 0, totalCount: 3 }))
  await assert.rejects(service.list({}, signal), TypeError)
  fetch.mock.mockImplementation(path => {
    assert.equal(path, '/api/found-items/53')
    return ok({ ...detail, locationDetail: null, description: null, imageUrl: '/uploads/../bad.png' })
  })
  const view = await service.detail(53, signal)
  assert.equal(view.locationDetail, undefined)
  assert.equal(view.description, undefined)
  assert.equal(view.image, '')
  assert.equal(view.myClaimStatus, null)
  fetch.mock.mockImplementation(() => Response.json({ success: false, code: 'NOT_FOUND', message: '없음' }, { status: 404 }))
  await assert.rejects(service.detail(53, signal), { kind: 'not-found' })
  fetch.mock.mockImplementation(() => new Response('proxy error', { status: 502 }))
  await assert.rejects(service.list({}, signal), { kind: 'server-error' })
})

test('현재 역할, 소유권, 내 신청 이력, 상태와 서버의 신청 판정을 확인한다', () => {
  assert.equal(eligibility(undefined, detail), 'sign-in-required')
  assert.equal(eligibility('admin', detail), 'student-only')
  assert.equal(eligibility('student', detail), undefined)
  assert.equal(eligibility('student', { ...detail, status: 'CLAIM_REQUESTED' }), undefined)
  assert.equal(eligibility('student', { ...detail, isMine: true }), 'own-item')
  for (const status of ['PENDING', 'APPROVED', 'COMPLETED']) {
    assert.equal(eligibility('student', { ...detail, myClaimStatus: status }), 'already-requested')
  }
  assert.equal(eligibility('student', { ...detail, myClaimStatus: 'REJECTED' }), 'rejected')
  assert.equal(eligibility('student', { ...detail, myClaimStatus: 'CANCELLED' }), 'cancelled')
  assert.equal(eligibility('student', { ...detail, status: 'AWAITING_PICKUP' }), 'awaiting-pickup')
  assert.equal(eligibility('student', { ...detail, status: 'CLAIMED' }), 'claimed')
  assert.equal(eligibility('student', { ...detail, claimEligibility: 'closed' }), 'closed')
})

test('취소 전에 전송한 검색 응답은 늦게 도착해도 사용할 수 없다', async t => {
  const old = Promise.withResolvers()
  t.mock.method(globalThis, 'fetch', path => path.includes('keyword=old') ? old.promise : ok({ items: [], page: 0, size: 20, totalCount: 0 }))
  const previous = new AbortController()
  const stale = service.list({ keyword: 'old' }, previous.signal)
  const checkStale = assert.rejects(stale, { kind: 'aborted' })
  previous.abort()
  const latest = await service.list({ keyword: 'new' }, new AbortController().signal)
  old.resolve(ok({ items: [item], page: 0, size: 20, totalCount: 1 }))
  await checkStale
  assert.equal(latest.totalCount, 0)
})
