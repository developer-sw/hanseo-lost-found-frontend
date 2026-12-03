import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let runtime, items, claims, handovers, routes, review, client
before(async () => {
  runtime = await createServer({
    configFile: false, envDir: false, optimizeDeps: { noDiscovery: true, include: [] },
    define: { 'import.meta.env.VITE_API_BASE_URL': '""' },
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  })
  ;[items, claims, handovers, routes, review, client] = await Promise.all([
    'services/adminItems', 'services/adminClaims', 'services/adminHandovers',
    'app/adminRoutes', 'utils/adminClaimReview', 'services/apiClient',
  ].map(path => runtime.ssrLoadModule('/src/' + path + '.ts')))
})
after(async () => runtime?.close())
const ok = data => Response.json({ success: true, data })
const time = '2026-12-01T15:01:00'
const item = { foundItemId: 81, itemName: '연습 물품', categoryName: '서버 분류', buildingName: '본관', locationDetail: null,
  foundAt: time, imageUrl: null, status: 'CLAIM_REQUESTED', createdAt: time, claimCount: 4 }
const bundle = { item, handoverId: null, claims: [{ claimId: 42, status: 'PENDING', requestedAt: time,
  student: { name: '가상 신청자', studentId: '예시 ID', phone: '비공개' }, ownershipEvidence: '가상 증빙', lostItem: null, processedAt: null }] }

test('A2 uses server totals, registration time and URL pagination', async t => {
  const summary = { total: 35, counts: { STORED: 30, CLAIM_REQUESTED: 4, CLAIMED: 1, AWAITING_PICKUP: 0 } }
  t.mock.method(globalThis, 'fetch', path => {
    if (path === '/api/admin/summary') return ok(summary)
    assert.equal(path, '/api/admin/found-items?page=1&size=20')
    return ok({ items: [item], page: 1, size: 20, totalCount: 35 })
  })
  const page = await items.adminItemsService.list('all', 1)
  assert.equal(page.items[0].categoryName, item.categoryName)
  assert.equal(page.items[0].claimCount, 4)
  assert.equal(page.items[0].registeredAt, time + '+09:00')
  assert.equal(page.pagination.totalCount, 35)
  assert.deepEqual(page.summary, summary)
  for (const raw of ['-1', 'Infinity', '1.5', '2147483648']) assert.equal(routes.getAdminItemsPage(new URLSearchParams({ page: raw })), 0)
  assert.equal(routes.getAdminItemsPath('STORED', undefined, undefined, 1), '/admin/items?status=STORED&page=1')
})

test('A3 selects queue or item history and limits review to eligible pending claims', async t => {
  t.mock.method(globalThis, 'fetch', path => {
    if (path === '/api/admin/claims') return ok([])
    assert.equal(path, '/api/admin/found-items/81/claims')
    return ok(bundle)
  })
  assert.deepEqual((await claims.adminClaimsService.list({})).groups, [])
  const { groups: [group] } = await claims.adminClaimsService.list({ foundItemId: '81' })
  const [row] = group.claims
  assert.equal(row.linkedLostItem, null)
  assert.equal(row.processedAt, null)
  assert.equal(row.ownershipProof, bundle.claims[0].ownershipEvidence)
  assert.equal('phone' in row.applicant, false)
  assert.equal(review.canReviewAdminClaim(group, row), true)
  for (const status of ['APPROVED', 'REJECTED', 'CANCELLED', 'COMPLETED']) assert.equal(review.canReviewAdminClaim(group, { ...row, status }), false)
  assert.equal(review.canReviewAdminClaim({ ...group, item: { ...group.item, status: 'AWAITING_PICKUP' } }, row), false)
})

test('one approval preserves server rejection IDs, handover and optional closure', async t => {
  let calls = 0
  t.mock.method(globalThis, 'fetch', (path, options) => {
    calls++
    assert.equal(options.method, 'POST')
    assert.equal(path, '/api/admin/claims/42/approve')
    return ok({ claimId: 42, claimStatus: 'APPROVED', itemStatus: 'AWAITING_PICKUP', rejectedClaimIds: [48, 49],
      handover: { handoverId: 19, status: 'WAITING' }, closedLostItemId: null })
  })
  const result = await claims.adminClaimsService.approve('42')
  assert.deepEqual(result.rejectedClaimIds, ['48', '49'])
  assert.deepEqual(result.handover, { id: '19', status: 'WAITING' })
  assert.equal(result.closedLostItemId, null)
  assert.equal(calls, 1)
})

test('optional rejection reason obeys UTF-16 limit and item state comes from response', async t => {
  const bodies = []
  t.mock.method(globalThis, 'fetch', (path, options) => {
    assert.equal(path, '/api/admin/claims/42/reject')
    bodies.push(JSON.parse(options.body))
    return ok({ claimId: 42, claimStatus: 'REJECTED', itemStatus: bodies.length === 1 ? 'CLAIM_REQUESTED' : 'STORED' })
  })
  const reason = '가' + '🔎'.repeat(127)
  assert.equal((await claims.adminClaimsService.reject('42', reason)).itemStatus, 'CLAIM_REQUESTED')
  assert.equal((await claims.adminClaimsService.reject('42', ' ')).itemStatus, 'STORED')
  await assert.rejects(claims.adminClaimsService.reject('42', reason + '가'), RangeError)
  assert.deepEqual(bodies, [{ reason }, {}])
})

test('conflicts, missing resource and uncertain transport never replay the POST', async t => {
  let code
  let calls = 0
  t.mock.method(globalThis, 'fetch', () => {
    calls++
    if (!code) throw new TypeError('offline')
    return Response.json({ success: false, code, message: '검증' }, { status: code === 'NOT_FOUND' ? 404 : 409 })
  })
  for (const [server, expected] of [['OWNER_ALREADY_CONFIRMED', 'already-confirmed'], ['CLAIM_NOT_PENDING', 'already-processed']]) {
    code = server
    assert.deepEqual(await claims.adminClaimsService.approve('42'), { status: 'conflict', reason: expected })
  }
  code = 'NOT_FOUND'
  assert.equal((await claims.adminClaimsService.reject('42')).status, 'not-found')
  code = undefined
  assert.equal((await claims.adminClaimsService.approve('42')).status, 'error')
  assert.equal(calls, 4)
})

test('A4 keeps date-filtered summary and actual handover ID without guessing optional fields', async t => {
  const row = { handoverId: 19, status: 'DONE', item: { foundItemId: 81, itemName: '물품', imageUrl: null, status: 'CLAIMED' },
    claim: { claimId: 42, status: 'COMPLETED', approvedAt: time }, finderName: '습득자', ownerName: '주인',
    building: null, placeSetAt: null, completedAt: time, finderReadyUntil: null, ownerReadyUntil: null }
  t.mock.method(globalThis, 'fetch', path => {
    assert.equal(path, '/api/admin/handovers?from=2026-12-01&to=2026-12-01')
    return ok({ summary: { ongoing: 5, placeSet: 2, done: 1 }, items: [row] })
  })
  const result = await handovers.adminHandoversService.list({ filter: 'all', from: '2026-12-01', to: '2026-12-01', foundItemId: '81' })
  assert.equal(result.selectedId, '19')
  assert.deepEqual(result.summary, { ongoing: 5, placeSet: 2, done: 1 })
  assert.equal(result.items[0].buildingName, undefined)
  assert.equal(result.items[0].placeSetAt, undefined)
  assert.equal(result.items[0].completedAt, time + '+09:00')
  assert.equal('categoryName' in result.items[0].item, false)
  assert.equal('foundAt' in result.items[0].item, false)
})

test('A4 상세에서 각 당사자의 유효 기한과 확정된 장소를 독립적으로 보존한다', async t => {
  const row = {
    handoverId: 19, status: 'PLACE_SET', finderName: '습득자', ownerName: '주인',
    item: { foundItemId: 81, itemName: '물품', imageUrl: null, status: 'AWAITING_PICKUP' },
    claim: { claimId: 42, status: 'APPROVED', approvedAt: time },
    finderReadyUntil: '2026-12-01T15:32:00', ownerReadyUntil: '2026-12-01T15:45:00+09:00',
    placeSetAt: time, building: { buildingId: 4, name: '본관' }, completedAt: null,
  }
  t.mock.method(globalThis, 'fetch', path => {
    assert.equal(path, '/api/admin/handovers/19')
    return ok(row)
  })
  const { handover } = await handovers.adminHandoversService.getById('19')
  assert.equal(handover.finderReadyUntil, '2026-12-01T15:32:00+09:00')
  assert.equal(handover.ownerReadyUntil, row.ownerReadyUntil)
  assert.equal(handover.buildingName, '본관')
  assert.equal(handover.placeSetAt, time + '+09:00')
  row.finderReadyUntil = null
  const next = await handovers.adminHandoversService.getById('19')
  assert.equal(next.handover.finderReadyUntil, null)
  assert.equal(next.handover.ownerReadyUntil, row.ownerReadyUntil)
  assert.equal(next.handover.buildingName, '본관')
})

test('late admin evidence is discarded after logout or account change', async t => {
  const response = Promise.withResolvers()
  t.mock.method(globalThis, 'fetch', () => response.promise)
  const pending = claims.adminClaimsService.list({})
  client.invalidateSessionRequests()
  response.resolve(ok([bundle]))
  assert.equal((await pending).status, 'error')
})

test('a malformed successful POST envelope does not confirm an admin decision', async t => {
  let value = { claimId: 42, claimStatus: 'APPROVED', itemStatus: 'AWAITING_PICKUP', rejectedClaimIds: [], closedLostItemId: null }
  t.mock.method(globalThis, 'fetch', () => ok(value))
  assert.equal((await claims.adminClaimsService.approve('42')).status, 'error')
  value = { claimId: 43, claimStatus: 'REJECTED', itemStatus: 'STORED' }
  assert.equal((await claims.adminClaimsService.reject('42')).status, 'error')
})
