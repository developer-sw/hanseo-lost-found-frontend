import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, validate, lostItems, matches, adapters, getNavigation
const catalog = {
  categories: [{ categoryId: 21, name: '전자기기' }],
  buildings: [{ buildingId: 41, name: '기타', demoSelectable: false }],
}
const fields = {
  itemName: ' 에어팟 ', categoryId: '21', buildingId: '41', lostAt: '2026-12-01T13:00',
  locationDetail: ' ', description: ' 작은 스티커 ',
}
const now = new Date('2026-12-01T04:00:00Z')
const detail = {
  lostItemId: 7, itemName: '에어팟', categoryId: 21, categoryName: '전자기기',
  buildingId: 41, buildingName: '기타', lostAt: '2026-12-01T13:00:00', status: 'CLOSED',
  createdAt: '2026-12-01T13:01:00+09:00', locationDetail: null, description: null,
}
const candidate = {
  foundItemId: 12, itemName: '에어팟 프로', categoryId: 21, categoryName: '전자기기',
  buildingName: '기타', locationDetail: null, foundAt: '2026-12-01T14:30:00',
  imageUrl: '/uploads/12.jpg', status: 'STORED', claimEligibility: 'allowed',
  score: 60, reasons: [{ code: 'CATEGORY', label: '카테고리 일치', points: 30 }],
}
const ok = (data, status = 200) => Response.json({ success: true, data }, { status })

before(async () => {
  vite = await createServer({
    configFile: false, envDir: false,
    optimizeDeps: { noDiscovery: true, include: [] },
    define: { 'import.meta.env.VITE_API_BASE_URL': '""' },
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  })
  validate = await vite.ssrLoadModule('/src/utils/lostReportValidation.ts')
  lostItems = (await vite.ssrLoadModule('/src/services/lostReports.ts')).lostItemsApi
  matches = await vite.ssrLoadModule('/src/services/matches.ts')
  adapters = await vite.ssrLoadModule('/src/utils/studentApiAdapters.ts')
  getNavigation = (await vite.ssrLoadModule('/src/app/foundItemRoutes.ts')).getFoundItemNavigation
})

after(async () => vite?.close())

test('신고는 일치하는 서버 숫자 ID와 기타 건물을 받아 한국 시각을 그대로 전송한다', async (t) => {
  const result = validate.validateApiLostReport(fields, catalog, now)
  assert.equal(result.status, 'valid')
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, '/api/lost-items')
    assert.equal(options.method, 'POST')
    assert.equal(options.credentials, 'include')
    assert.deepEqual(JSON.parse(options.body), {
      itemName: '에어팟', categoryId: 21, buildingId: 41, lostAt: '2026-12-01T13:00:00+09:00', description: '작은 스티커',
    })
    return ok({ lostItemId: 7, matches: [candidate] }, 201)
  })
  assert.equal((await lostItems.create(result.request)).lostItemId, 7)
  assert.equal(fetch.mock.callCount(), 1)
  assert.equal(Date.parse(result.request.lostAt), now.getTime())
})

test('필수값, 미래 날짜, Java 문자열 길이, 다른 카탈로그 ID를 검사한다', () => {
  const invalid = validate.validateApiLostReport({
    itemName: '', categoryId: 'electronics', lostAt: '2026-12-01T13:01', buildingId: '42',
    locationDetail: '가'.repeat(101), description: '🟩'.repeat(501),
  }, catalog, now)
  assert.equal(invalid.status, 'invalid')
  assert.equal(Object.keys(invalid.errors).length, 6)
  assert.equal(validate.validateApiLostReport({ ...fields, itemName: '가'.repeat(101) }, catalog, now).status, 'invalid')
  assert.equal(validate.validateApiLostReport({ ...fields, itemName: '가'.repeat(100), locationDetail: '가'.repeat(100), description: '가'.repeat(1000) }, catalog, now).status, 'valid')
  assert.equal(validate.validateApiLostReport({ ...fields, lostAt: '2026-11-31T13:00' }, catalog, now).status, 'invalid')
})

test('분실 신고 요청의 명시 오류와 불명확한 전송 오류를 보존하고 POST를 한 번만 호출한다', async (t) => {
  const { request } = validate.validateApiLostReport(fields, catalog, now)
  const fetchMock = t.mock.method(globalThis, 'fetch', () => Response.json({
    success: false, code: 'FUTURE_DATE', message: '미래 일시',
  }, { status: 400 }))
  await assert.rejects(lostItems.create(request), { status: 400, code: 'FUTURE_DATE' })
  fetchMock.mock.mockImplementation(() => { throw new TypeError('offline') })
  await assert.rejects(lostItems.create(request), { kind: 'network-error' })
  assert.equal(fetchMock.mock.callCount(), 2)
})

test('등록·재조회 응답에서 서버 순위, 근거, 점수 및 신청 상태를 보존한다', () => {
  const rows = [candidate,
    { ...candidate, foundItemId: 16, claimEligibility: 'already-requested', score: 60 },
    { ...candidate, foundItemId: 15, claimEligibility: 'rejected', score: 40, imageUrl: null, reasons: [] },
  ]
  for (let count = 0; count <= 3; count++) {
    const mapped = matches.toMatchCandidates({ matches: rows.slice(0, count) })
    assert.deepEqual(mapped.map(({ id, score }) => [id, score]), rows.slice(0, count).map(({ foundItemId, score }) => [String(foundItemId), score]))
  }
  const [first, second, third] = matches.toMatchCandidates({ matches: rows })
  assert.deepEqual(first.reasons, candidate.reasons)
  assert.equal(first.image, '/uploads/12.jpg')
  assert.equal(first.foundAt, '2026-12-01T14:30:00+09:00')
  assert.equal(second.claimEligibility.status, 'already-requested')
  assert.equal(third.claimEligibility.status, 'rejected')
  assert.equal(third.image, '')
  assert.deepEqual(third.reasons, [])
  assert.equal(matches.toMatchCandidates({ matches: [{ ...candidate, claimEligibility: 'cancelled' }] })[0].claimEligibility.status, 'cancelled')
  assert.throws(() => matches.toMatchCandidates({ matches: null }), TypeError)
})

test('종료된 신고 요약과 실제 상세의 S4 복귀 경로를 유지한다', async (t) => {
  t.mock.method(globalThis, 'fetch', (path) => {
    assert.ok(['/api/lost-items/7', '/api/lost-items/7/matches'].includes(path))
    return ok(path.endsWith('/matches') ? { matches: [] } : detail)
  })
  const report = adapters.toLostItemView(await lostItems.getById(7))
  assert.equal(report.categoryId, 21)
  assert.equal(report.categoryName, '전자기기')
  assert.equal(report.lostAt, '2026-12-01T13:00:00+09:00')
  assert.equal(report.status, 'CLOSED')
  assert.deepEqual(matches.toMatchCandidates(await matches.matchesApi.getByReportId(7)), [])
  const navigation = getNavigation(new URLSearchParams('lostReportId=7'), true)
  assert.equal(navigation.backHref, '/report/lost/7/matches')
  assert.deepEqual(navigation.claimContext, { source: 'match', lostReportId: '7' })
  assert.equal(getNavigation(new URLSearchParams('lostReportId=demo-id'), true).backHref, '/found')
})

test('본인 조회가 아닌 경우와 없는 신고의 HTTP 오류를 유지한다', async (t) => {
  t.mock.method(globalThis, 'fetch', (path) => {
    const status = path.endsWith('/matches') ? 404 : 403
    return Response.json({ success: false, code: status === 403 ? 'FORBIDDEN' : 'NOT_FOUND', message: '' }, { status })
  })
  await assert.rejects(lostItems.getById(7), { status: 403 })
  await assert.rejects(matches.matchesApi.getByReportId(7), { status: 404 })
})
