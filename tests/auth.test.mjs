import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { after, before, beforeEach, mock, test } from 'node:test'
import { createServer } from 'vite'

let vite, session, client, authService, validateSignup, afterLogin
let handler, requests
const user = { role: 'STUDENT', loginId: '00000000', name: '모의 학생', department: '모의 학과' }
const request = { role: 'student', studentId: user.loginId, password: 'A1' + randomUUID() }
const ok = (data, status = 200) => Response.json({ success: true, data }, { status })
const fail = (code, status) => Response.json({ success: false, code, message: code }, { status })

before(async () => {
  vite = await createServer({
    configFile: false, envDir: false,
    optimizeDeps: { noDiscovery: true, include: [] },
    define: { 'import.meta.env.VITE_DATA_MODE': '"api"', 'import.meta.env.VITE_API_BASE_URL': '""' },
    server: { middlewareMode: true, hmr: false, watch: null },
  })
  session = await vite.ssrLoadModule('/src/services/session.ts')
  client = await vite.ssrLoadModule('/src/services/apiClient.ts')
  authService = (await vite.ssrLoadModule('/src/services/auth.ts')).authService
  validateSignup = (await vite.ssrLoadModule('/src/utils/authValidation.ts')).validateSignup
  afterLogin = (await vite.ssrLoadModule('/src/app/authRoutes.ts')).afterLogin
  globalThis.window = Object.assign(new EventTarget(), { location: { origin: 'http://localhost' } })
  globalThis.document = new EventTarget()
  globalThis.BroadcastChannel = undefined
  mock.method(globalThis, 'fetch', async (path, options) => {
    requests.push(path)
    assert.equal(options.credentials, 'include')
    assert.equal(options.cache, 'no-store')
    return handler(path, options)
  })
})

beforeEach(async () => {
  requests = []
  handler = () => fail('LOGIN_REQUIRED', 401)
  await session.restoreSession()
  requests.length = 0
})

after(async () => {
  mock.restoreAll()
  await vite?.close()
})

test('가입 입력 규칙, 서버 요청 필드, 201 성공과 중복 학번', async () => {
  const form = { studentId: '012345678', name: user.name, department: user.department, phoneNumber: '01012345678',
    password: request.password, passwordConfirmation: request.password }
  for (const studentId of [user.loginId, '0123456789', '01234567A']) {
    assert.ok(validateSignup({ ...form, studentId }, true).studentId, studentId)
  }
  for (const phoneNumber of ['0101234567', '010123456789', '01112345678', '010x12345678']) {
    assert.ok(validateSignup({ ...form, phoneNumber }, true).phoneNumber, phoneNumber)
  }
  const invalid = validateSignup({ ...form, studentId: '1', password: 'x', phoneNumber: '', name: '', department: '' }, true)
  assert.equal(Object.keys(invalid).length, 6)
  handler = (path, options) => {
    assert.equal(path, '/api/auth/signup')
    assert.deepEqual(JSON.parse(options.body), {
      studentId: form.studentId, name: form.name, department: form.department,
      password: form.password, phone: '010-1234-5678',
    })
    return ok({ studentId: form.studentId }, 201)
  }
  for (const phoneNumber of [form.phoneNumber, '010-1234-5678']) {
    const values = { ...form, phoneNumber }
    assert.deepEqual(validateSignup(values, true), {})
    assert.equal((await authService.registerStudent(values)).status, 'registered')
  }
  assert.equal(session.getSession().status, 'anonymous')
  handler = () => fail('STUDENT_ID_DUPLICATE', 409)
  assert.equal((await authService.registerStudent(form)).status, 'duplicate-student-id')
  handler = () => fail('VALIDATION_FAILED', 400)
  await assert.rejects(authService.registerStudent(form), { code: 'VALIDATION_FAILED' })
})

test('늦은 세션 조회와 중복 로그인이 새 로그인 결과를 덮어쓰지 않는다', async () => {
  const oldMe = Promise.withResolvers()
  const signingIn = Promise.withResolvers()
  handler = (path) => path.endsWith('/me') ? oldMe.promise : signingIn.promise
  const restore = session.restoreSession()
  await session.restoreSession()
  const login = session.login(request)
  await assert.rejects(session.login(request))
  signingIn.resolve(ok(user))
  await login
  oldMe.resolve(ok({ ...user, role: 'ADMIN' }))
  await restore
  assert.equal(session.getSession().user.role, 'student')
  assert.deepEqual(requests, ['/api/auth/me', '/api/auth/login'])
})

test('연결 오류와 재시도, 잘못된 자격 증명, 세션 만료, 권한 부족을 구분한다', async () => {
  handler = () => { throw new TypeError('offline') }
  await session.restoreSession()
  assert.equal(session.getSession().status, 'error')
  handler = () => fail('SESSION_EXPIRED', 401)
  await session.restoreSession()
  assert.equal(session.getSession().status, 'expired')
  handler = () => fail('LOGIN_FAILED', 401)
  assert.equal((await session.login(request)).status, 'invalid-credentials')
  assert.equal(session.getSession().status, 'expired')
  handler = () => ok(user)
  await session.restoreSession()
  handler = () => fail('FORBIDDEN', 403)
  await assert.rejects(client.apiRequest('/api/admin/summary'), { kind: 'forbidden' })
  assert.equal(session.getSession().status, 'authenticated')
})

test('로그아웃 실패 시 세션을 유지하고 성공 후 이전 보호 요청을 폐기한다', async () => {
  handler = () => ok(user)
  await session.restoreSession()
  handler = () => { throw new TypeError('offline') }
  await assert.rejects(session.logout(), { kind: 'network-error' })
  assert.equal(session.getSession().status, 'authenticated')
  const oldList = Promise.withResolvers()
  handler = (path) => path === '/api/auth/logout' ? ok(null) : oldList.promise
  const stale = client.apiRequest('/api/me/claims')
  await session.logout()
  oldList.resolve(ok([]))
  await assert.rejects(stale)
  assert.equal(session.getSession().status, 'anonymous')
})

test('리턴 경로는 학생이 접근할 수 있는 내부 화면으로 제한한다', () => {
  for (const next of ['//example.org', 'https://example.org', '/admin', '/found/..//example.org']) {
    assert.equal(afterLogin('student', next), '/')
  }
  assert.equal(afterLogin('student', '/found?q=abc'), '/found?q=abc')
  assert.equal(afterLogin('admin', '/my'), '/admin')
})

test('부트스트랩 중복 실행, 유휴 후 재확인, 보호 요청 401과 다른 오류를 구분한다', async (t) => {
  handler = () => ok(user)
  session.startSession()
  session.startSession()
  await new Promise(resolve => setImmediate(resolve))
  assert.deepEqual(requests, ['/api/auth/me'])
  window.dispatchEvent(new Event('keydown'))
  assert.equal(requests.length, 1)

  const later = Date.now() + 30 * 60_000 + 1
  t.mock.method(Date, 'now', () => later)
  handler = () => fail('SESSION_EXPIRED', 401)
  window.dispatchEvent(new Event('keydown'))
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(session.getSession().status, 'expired')
  for (const [code, status] of [['SESSION_EXPIRED', 'expired'], ['LOGIN_REQUIRED', 'anonymous']]) {
    handler = () => ok(user)
    await session.restoreSession()
    handler = () => fail(code, 401)
    await assert.rejects(client.apiRequest('/api/me/claims'), { code })
    assert.equal(session.getSession().status, status)
  }
})

test('관리자 탭을 선택해도 실제 응답의 역할만 사용한다', async () => {
  handler = () => ok(user)
  const result = await session.login({ role: 'admin', adminId: user.loginId, password: request.password })
  assert.equal(result.user.role, 'student')
  handler = () => ok({ ...user, role: 'UNKNOWN' })
  await session.restoreSession()
  assert.equal(session.getSession().status, 'error')
})
