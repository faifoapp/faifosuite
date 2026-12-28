// Roles, access rules and a person's own page over HTTP: each page as the client reads it, the
// addresses and posts that existed before, and who is refused.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'

const FORM = { 'content-type': 'application/x-www-form-urlencoded' }
const CROSS = { ...FORM, origin: 'https://cross-site.example' }
const PASSWORD = 'correct horse'

const boot = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'acme', branch: 'root:acme', branches: ['root:acme'] }
  const fixture = async (name: string, input: Record<string, unknown>) => {
    const { value } = await app.fixture.call<Row>(name, input, { scope })
    assert.notEqual(value?.ok, false, `${name}: ${JSON.stringify(value)}`)
  }
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'Lá Xanh' })
  await fixture('company.saveCompany', { id: 'acme', code: 'ACME', partnerId: 'acme-party', currency: 'VND' })
  for (const [id, superuser] of [
    ['admin', true],
    ['clerk', false],
  ] as const) {
    await fixture('user.createUser', {
      id,
      login: id,
      password: PASSWORD,
      name: id,
      defaultCompanyId: 'acme',
      defaultBranchId: 'root:acme',
      ...(superuser ? { superuser: true } : {}),
    })
    await fixture('user.grantCompany', { id: `${id}:acme`, userId: id, companyId: 'acme' })
  }
  await app.client.login({ login: 'admin', password: PASSWORD })
  const clerk = app.client.anonymous()
  await clerk.login({ login: 'clerk', password: PASSWORD })
  const page = async (path: string, client: typeof clerk = app.client) => {
    const response = await client.get(path, { headers: { 'x-faifosuite-page': 'data-v1' } })
    assert.equal(response.status, 200, path)
    assert.equal(response.headers.get('cache-control'), 'private, no-store')
    return ((await response.json()) as { data: Record<string, any> }).data
  }
  const post = (
    path: string,
    values: Record<string, string>,
    { headers = FORM as Record<string, string>, client = app.client as typeof clerk } = {},
  ) => client.post(path, new URLSearchParams(values), { headers, redirect: 'manual' })
  return { app, clerk, page, post }
}

test('roles and access rules: a warm shell gets the first page of rows with the page', async (t) => {
  const { app, clerk, page } = await boot(t)

  const roles = await page('/admin/roles?lang=en')
  assert.equal(roles.createHref, null, 'a custom role cannot be assigned, so none is created')
  assert.equal(roles.list.href, '/admin/roles?lang=en')
  assert.ok(Array.isArray(roles.list.initial.rows))
  assert.equal((await page('/admin/roles?lang=en&q=nothing-like-this')).list.initial.rows.length, 0)

  const rules = await page('/admin/access-policies?lang=en')
  assert.equal(rules.createHref, '/admin/access-policies?lang=en&record=user.accessPolicy%3Anew')
  assert.equal(rules.list.initial.isEmpty, true)
  assert.equal(rules.list.labels.create, 'Create rule')

  // The list of rules is refused as a page; the roles page opens and its rows are refused.
  for (const headers of [{}, { 'x-faifosuite-page': 'data-v1' }] as Record<string, string>[])
    assert.equal((await clerk.get('/admin/access-policies', { headers })).status, 403)
  assert.equal((await page('/admin/roles', clerk)).list.initial, undefined, 'no role leaves the server')
  for (const path of ['/admin/roles', '/admin/access-policies'])
    assert.equal((await app.client.post(path, '', { headers: FORM })).status, 405)
})

test('profile: the page is the reader’s own, with sessions by place and none of its secrets', async (t) => {
  const { app, clerk, page } = await boot(t)
  const own = await page('/admin/profile?lang=en', clerk)
  assert.deepEqual(own.account, { name: 'clerk', login: 'clerk', email: null, accessKind: 'internal' })
  assert.equal(own.timezone.action, '/admin/profile/timezone?lang=en')
  assert.equal(own.password.action, '/admin/profile/password?lang=en')
  assert.equal(own.sessions.length, 1)
  assert.equal(own.sessions[0].current, true)
  assert.equal(own.sessions[0].revokeAction, null, 'the session in use is not ended from here')
  assert.equal(own.sessions[0].company, 'Lá Xanh', 'a place reads by name, not by id')
  assert.equal(own.sessions[0].branch, 'Root branch')
  assert.match(own.integration, /href="\/admin\/oauth\/link"/)

  const html = await (await clerk.get('/admin/profile?lang=vi')).text()
  assert.match(html, /<h1[^>]*>(?:<[^>]*>)*Hồ sơ của tôi/)
  assert.match(html, /id="user-profile-help"/)
  assert.doesNotMatch(html, /root:acme/)
  // Nothing was chosen yet, and the page says so instead of naming the first timezone.
  assert.match(html, /<option[^>]*\bselected\b[^>]*>(?:<!--[^>]*-->)*Chọn múi giờ/)
  assert.equal(
    (await app.client.anonymous().get('/admin/profile', { redirect: 'manual' })).status >= 300,
    true,
  )
})

test('profile: timezone, password and sessions keep their posts and say what changed', async (t) => {
  const { app, clerk, page, post } = await boot(t)
  const mine = { client: clerk }

  for (const [path, action] of [
    ['/admin/profile/timezone', 'save'],
    ['/admin/profile/password', 'change'],
  ] as const) {
    assert.equal((await post(path, { action }, { ...mine, headers: CROSS })).status, 403, path)
    assert.equal((await post(path, { action: 'other' }, mine)).status, 400, path)
    assert.equal((await clerk.get(path)).status, 405, path)
  }

  const saved = await post('/admin/profile/timezone?lang=en', { timezone: 'Asia/Singapore' }, mine)
  assert.equal(saved.status, 303)
  assert.equal(saved.headers.get('location'), '/admin/profile?result=timezone&lang=en')
  assert.equal((await page('/admin/profile', clerk)).timezone.value, 'Asia/Singapore')
  const wrong = await post('/admin/profile/timezone', { timezone: 'Nowhere/Land' }, mine)
  assert.equal(wrong.headers.get('location'), '/admin/profile?invalid=timezone')
  const refusedZone = await page('/admin/profile?invalid=timezone&lang=en', clerk)
  assert.equal(refusedZone.timezone.error, 'Timezone must be a valid IANA name.')
  assert.equal(refusedZone.timezone.value, 'Asia/Singapore')
  assert.equal((await page('/admin/profile?result=unknown', clerk)).result, null)

  const refuse = async (values: Record<string, string>) => {
    const html = await (await post('/admin/profile/password?lang=en', values, mine)).text()
    for (const typed of Object.values(values))
      assert.ok(!html.includes(typed), 'a password is never sent back')
    return html
  }
  const current = await refuse({ currentPassword: 'not my password', newPassword: 'battery staple' })
  assert.match(
    current,
    /name="currentPassword"[^>]*aria-invalid="true"[\s\S]*?The current password is incorrect\.[\s\S]*?name="newPassword"/,
  )
  const short = await refuse({ currentPassword: PASSWORD, newPassword: 'short1' })
  assert.match(short, /name="newPassword"[^>]*aria-invalid="true"/)

  // Another place signed in as the same person is ended by name, then by a password change.
  const other = app.client.anonymous()
  await other.login({ login: 'clerk', password: PASSWORD })
  const revoke = (await page('/admin/profile?lang=en', clerk)).sessions.find((row: Row) => !row.current)
    .revokeAction as string
  assert.equal((await post(revoke, { action: 'revoke' }, { ...mine, headers: CROSS })).status, 403)
  assert.equal((await post(revoke, { action: 'revoke' })).status, 403, 'only the person themselves')
  assert.equal((await other.get('/admin/profile', { redirect: 'manual' })).status, 200)
  const ended = await post(revoke, { action: 'revoke' }, mine)
  assert.equal(ended.headers.get('location'), '/admin/profile?result=session&lang=en')
  assert.notEqual((await other.get('/admin/profile', { redirect: 'manual' })).status, 200)

  await other.login({ login: 'clerk', password: PASSWORD })
  const changed = await post(
    '/admin/profile/password?lang=en',
    { action: 'change', currentPassword: PASSWORD, newPassword: 'battery staple' },
    mine,
  )
  assert.equal(changed.headers.get('location'), '/admin/profile?result=password&lang=en')
  assert.equal((await page('/admin/profile?result=password', clerk)).result, 'password')
  assert.notEqual((await other.get('/admin/profile', { redirect: 'manual' })).status, 200)
})
