import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let runtime, claims, client, proof, feedback, activity, routes, reports, adapter
before(async () => {
  runtime = await createServer({
    configFile: false, envDir: false, optimizeDeps: { noDiscovery: true, include: [] },
    define: { 'import.meta.env.VITE_API_BASE_URL': '""' },
    server: { middlewareMode: true, ws: false, hmr: false, watch: null },
  })
  const load = (path) => runtime.ssrLoadModule('/src/' + path + '.ts')
  ;[claims, client, proof, feedback, activity, routes, reports, adapter] = await Promise.all([
    'services/claimRequests', 'services/apiClient', 'utils/claimRequestValidation', 'utils/myActivityFeedback',
    'utils/activityApiAdapters', 'app/foundItemRoutes', 'utils/foundReportValidation', 'utils/studentApiAdapters',
  ].map(load))
})
after(async () => runtime?.close())
const ok = (data, status = 200) => Response.json({ success: true, data }, { status })

test('증빙 필수와 전송 문자열의 Java UTF-16 길이를 함께 적용한다', () => {
  assert.equal(proof.validateOwnershipProof('  ', true).status, 'invalid')
  const value = '가'.repeat(998) + '🔎'
  assert.equal(proof.ownershipProofLength(' ' + value + ' ', true), 1000)
  assert.deepEqual(proof.validateOwnershipProof(' ' + value + ' ', true), { status: 'valid', ownershipProof: value })
  assert.equal(proof.validateOwnershipProof(value + '가', true).status, 'invalid')
  assert.equal(proof.validateOwnershipProof('🔎'.repeat(750)).status, 'valid')
})

test('본인의 OPEN 분실 신고를 조회하고 숫자 ID 또는 미연결 값으로 수령 신청을 보낸다', async (t) => {
  const captured = []
  t.mock.method(globalThis, 'fetch', (path, options) => {
    if (options.method === 'GET') {
      assert.equal(path, '/api/me/lost-items?status=OPEN')
      return ok([
        { lostItemId: 7, itemName: '가상 신고', buildingName: '기타', lostAt: '2026-12-01T10:00:00', status: 'OPEN' },
        { lostItemId: 8, status: 'CLOSED' },
      ])
    }
    assert.equal(path, '/api/found-items/23/claims')
    assert.equal(options.credentials, 'include')
    captured.push(JSON.parse(options.body))
    return ok({ claimId: 31, status: 'PENDING' }, 201)
  })
  const { reports: eligible } = await claims.claimRequestService.listLinkableLostReports()
  assert.deepEqual(eligible.map(x => [x.lostItemId,x.lostAt]), [['7','2026-12-01T10:00:00+09:00']])
  assert.equal((await claims.claimRequestService.create({ foundItemId:'23',lostItemId:eligible[0].lostItemId,ownershipProof:'증빙' })).claimRequestId,'31')
  await claims.claimRequestService.create({ foundItemId:'23',lostItemId:null,ownershipProof:'증빙' })
  assert.deepEqual(captured,[{ownershipEvidence:'증빙',lostItemId:7},{ownershipEvidence:'증빙'}])
})

test('마이페이지 어댑터가 서버에 없는 필드를 추정하지 않고 상세 복귀 탭을 보존한다', () => {
  const found = activity.toMyFoundItemView({foundItemId:23,itemName:'물품',categoryName:'전자기기',buildingName:'기타',
    foundAt:'2026-12-01T10:00:00+09:00',status:'STORED',imageUrl:null,locationDetail:null,claimCount:2,handoverId:null})
  const claim = activity.toMyClaimView({claimId:31,status:'CANCELLED',requestedAt:'2026-12-01T10:00:00',
    foundItem:{foundItemId:23,itemName:'물품',imageUrl:null},handoverId:null})
  assert.equal(found.claimCount,2)
  assert.equal('registeredAt' in found,false)
  assert.equal('lostItemId' in claim,false)
  assert.equal('category' in claim.item,false)
  for (const tab of ['found','claims']) {
    assert.equal(routes.getFoundItemNavigation(new URLSearchParams({source:'my',tab}),true).backHref,'/my?tab='+tab)
  }
  assert.equal(routes.getFoundItemPath('23',{source:'match',lostReportId:'7',openClaim:true}),'/found/23?lostReportId=7&claim=1')
})

test('습득 신고 수정에서 기존 사진은 생략하고 교체 파일만 multipart에 담는다', () => {
  const catalog = {categories:[{categoryId:1}],buildings:[{buildingId:2}]}
  const fields = {itemName:'가상 물품', categoryId:'1',buildingId:'2',foundAt:'2026-12-01T12:00',locationDetail:'',description:'',photo:null}
  const now = new Date('2026-12-01T04:00:00Z')
  const kept = reports.validateApiFoundReportUpdate(fields,catalog,now,true)
  assert.equal(kept.status,'valid')
  assert.equal(adapter.toFoundItemFormData(kept.request).has('image'),false)
  const image = new File(['fixture'],'sample.png',{type:'image/png'})
  const changed = reports.validateApiFoundReportUpdate({...fields,photo:image},catalog,now,false)
  assert.equal(adapter.toFoundItemFormData(changed.request).get('image'),image)
  assert.equal(reports.validateApiFoundReportUpdate(fields,catalog,now,false).status,'invalid')
})

test('변경 충돌과 알 수 없는 결과는 동일 요청 재시도 대신 상태 확인으로 분류한다', () => {
  for(const [code,status] of [['LOST_ITEM_HAS_CLAIM','lost-has-claim'],['LOST_ITEM_CLOSED','lost-closed'],['ITEM_LOCKED','item-locked'],['CLAIM_NOT_PENDING','not-pending']]){
    assert.equal(feedback.toActivityMutationFailure(new client.ApiError('conflict','',{code,status:409})),status)
  }
  assert.equal(feedback.toActivityMutationFailure(new client.ApiError('network-error','')),'unknown-result')
})

test('이전 학생의 느린 목록 응답을 세션이 바뀐 뒤 폐기한다', async (t) => {
  const response = Promise.withResolvers()
  t.mock.method(globalThis,'fetch',()=>response.promise)
  const first = claims.claimRequestService.listLinkableLostReports()
  const stale = assert.rejects(first,{kind:'aborted'})
  client.invalidateSessionRequests()
  response.resolve(ok([]))
  await stale
})
