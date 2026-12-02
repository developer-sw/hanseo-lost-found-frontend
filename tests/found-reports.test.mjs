import assert from 'node:assert/strict'
import { after, before, test } from 'node:test'
import { createServer } from 'vite'

let vite, photos, validate, service
const pngHeader = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff])
const webpHeader = new TextEncoder().encode('RIFF0000WEBP')
const image = new File([pngHeader], 'sample.PNG', { type: 'image/png' })
const catalog = { categories: [{categoryId: 19, name: '전자기기'}], buildings: [{buildingId: 82, name: '기타', demoSelectable: false}] }
const now = new Date('2026-12-01T04:00:00Z')
const fields = { itemName: ' 물품 ', categoryId: '19', buildingId: '82', foundAt: '2026-12-01T13:00', locationDetail: ' ', description: ' 설명 ', photo: image }

before(async () => {
  vite = await createServer({ configFile: false, envDir: false, optimizeDeps: { noDiscovery: true, include: [] },
    define: { 'import.meta.env.VITE_API_BASE_URL': '""' }, server: { middlewareMode: true, ws: false, hmr: false, watch: null } })
  photos = await vite.ssrLoadModule('/src/utils/foundPhotoValidation.ts')
  validate = await vite.ssrLoadModule('/src/utils/foundReportValidation.ts')
  service = await vite.ssrLoadModule('/src/services/foundReports.ts')
})
after(async () => vite?.close())

test('JPEG·PNG의 확장자, MIME, 서명과 5 MiB 경계를 확인한다', async () => {
  const verify = (bytes, name, type) => photos.validateFoundPhotoFile(new File([bytes], name, { type }), true)
  assert.equal(await verify(pngHeader, '사진.PNG', 'image/png'), undefined)
  assert.equal(await verify(jpegHeader, '사진.JPEG', 'image/jpeg'), undefined)
  assert.ok(await verify(jpegHeader, '사진.png', 'image/jpeg'))
  assert.ok(await verify(jpegHeader, '사진.png', 'image/png'))
  assert.ok(await verify(pngHeader, '사진.png', ''))
  assert.ok(await verify([], '사진.png', 'image/png'))
  const boundary = new Uint8Array(5_242_880)
  boundary.set(pngHeader)
  assert.equal(await verify(boundary, '사진.png', 'image/png'), undefined)
  assert.ok(await verify(new Uint8Array(5_242_881), '사진.png', 'image/png'))
})

test('서버 모드의 미지원 형식을 거부하고 데모 WebP 지원은 유지한다', async () => {
  const webp = new File([webpHeader], '사진.webp', { type: 'image/webp' })
  assert.ok(await photos.validateFoundPhotoFile(webp, true))
  assert.equal(await photos.validateFoundPhotoFile(webp), undefined)
  for (const extension of ['heic','heif','gif']) {
    const image = new File([webpHeader], '사진.' + extension, { type: 'image/' + extension })
    assert.match(await photos.validateFoundPhotoFile(image, true), /JPEG/)
  }
})

test('카탈로그 ID, 기타 건물, 필수 항목과 Java 문자열 길이를 검증한다', () => {
  const result = validate.validateApiFoundReport(fields, catalog, now)
  assert.equal(result.status, 'valid')
  assert.deepEqual(result.request, { itemName: '물품', categoryId: 19, buildingId: 82, foundAt: '2026-12-01T13:00:00+09:00', locationDetail: undefined, description: '설명', image })
  const invalid = validate.validateApiFoundReport({ ...fields, itemName: '🟩'.repeat(51), categoryId: 'electronics',
    buildingId: 'other', foundAt: '2026-12-01T13:01', locationDetail: '가'.repeat(101), description: '가'.repeat(1001), photo: null }, catalog, now)
  assert.equal(invalid.status, 'invalid')
  assert.equal(Object.keys(invalid.errors).length, 7)
  assert.equal(validate.validateApiFoundReport({ ...fields, itemName: '가'.repeat(100), locationDetail: '가'.repeat(100), description: '가'.repeat(1000) }, catalog, now).status, 'valid')
})

test('검증된 파일을 image 필드로 보내고 Content-Type은 브라우저가 설정한다', async (t) => {
  const { request } = validate.validateApiFoundReport(fields, catalog, now)
  t.mock.method(globalThis,'fetch',(url,options)=>{
    assert.equal(url,'/api/found-items')
    assert.equal(options.method,'POST')
    assert.equal(options.credentials,'include')
    assert.equal(new Headers(options.headers).has('content-type'),false)
    assert.equal(options.body.get('image'),image)
    assert.deepEqual([...options.body.entries()].filter(([key])=>key!=='image'), [
      ['itemName','물품'],['categoryId','19'],['buildingId','82'],['foundAt','2026-12-01T13:00:00+09:00'],['description','설명'],
    ])
    return Response.json({success:true,data:{foundItemId:57}},{status:201})
  })
  assert.equal(await service.foundReportService.create(request),57)
  assert.equal(fetch.mock.callCount(),1)
})

test('잘못된 성공 응답과 413 HTML 및 400 오류를 분류하고 POST를 재시도하지 않는다', async (t) => {
  const { request } = validate.validateApiFoundReport(fields, catalog, now)
  const mock = t.mock.method(globalThis,'fetch',()=>Response.json({success:true,data:{foundItemId:0}},{status:201}))
  await assert.rejects(service.foundReportService.create(request), {kind:'invalid-response'})
  mock.mock.mockImplementation(()=>new Response('<html></html>',{status:413,headers:{'Content-Type':'text/html'}}))
  await assert.rejects(service.foundReportService.create(request), error => service.foundReportSubmissionError(error).field==='photo')
  for (const [code,field] of [['IMAGE_REQUIRED','photo'],['IMAGE_INVALID','photo'],['FUTURE_DATE','foundAt']]) {
    mock.mock.mockImplementation(()=>Response.json({success:false,code,message:'입력 오류'},{status:400}))
    await assert.rejects(service.foundReportService.create(request), error => service.foundReportSubmissionError(error).field===field)
  }
  mock.mock.mockImplementation(()=>{throw new TypeError('offline')})
  await assert.rejects(service.foundReportService.create(request), error => /저장됐을/.test(service.foundReportSubmissionError(error).message))
  assert.equal(mock.mock.callCount(),6)
})
