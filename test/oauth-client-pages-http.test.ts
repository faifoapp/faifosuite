// The sign-in provider and identity screens over HTTP: each page as the client reads it, the reads
// behind their dialogs, the addresses and forms that existed before the dialogs, and who is refused.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { providerInput } from '../packages/faifosuite/src/modules/oauth_backend/screens/providers/record.tsx'
import type { ProviderModalData } from '../packages/faifosuite/src/modules/oauth_backend/screens/providers/types.ts'

const PROVIDERS = '/admin/oauth/providers'
const IDENTITIES = '/admin/oauth/identities'
const FORM = { 'content-type': 'application/x-www-form-urlencoded' }
const CROSS = { ...FORM, origin: 'https://cross-site.example' }

const OKTA = {
  id: 'okta',
  code: 'okta',
  name: 'Okta Mẫu',
  protocol: 'oidc',
  issuer: 'https://okta.test',
  clientId: 'ket-client',
  clientAuthMethod: 'none',
  scopes: 'openid profile email',
  redirectUri: 'https://ket.test/auth/oauth/okta/callback',
  allowedAlgorithms: 'RS256',
  allowLinking: true,
  autoProvision: false,
  requireVerifiedEmail: true,
  active: true,
}

const boot = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'acme', branch: 'root:acme', branches: ['root:acme'] }
  const fixture = async (name: string, input: Record<string, unknown>) => {
    const { value } = await app.fixture.call<Row>(name, input, { scope })
    assert.notEqual(value?.ok, false, `${name}: ${JSON.stringify(value)}`)
    return value
  }
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' })
  for (const [id, superuser] of [
    ['admin', true],
    ['clerk', false],
  ] as const) {
    await fixture('user.createUser', {
      id,
      login: id,
      password: 'correct horse',
      name: id === 'admin' ? 'Quản trị' : 'Thu Hà',
      defaultCompanyId: 'acme',
      superuser,
    })
    await fixture('user.grantCompany', { id: `${id}:acme`, userId: id, companyId: 'acme' })
  }
  await fixture('oauth.saveProvider', OKTA)
  await app.client.login({ login: 'admin', password: 'correct horse' })
  const page = async (path: string) => {
    const response = await app.client.get(path, { headers: { 'x-faifosuite-page': 'data-v1' } })
    assert.equal(response.status, 200, path)
    return ((await response.json()) as { data: Record<string, any> }).data
  }
  const context = async (path: string) => {
    const response = await app.client.get(path)
    assert.equal(response.status, 200, path)
    return (await response.json()) as { data: Record<string, any>; messages: Record<string, string> }
  }
  const post = (path: string, values: Record<string, string>, headers: Record<string, string> = FORM) =>
    app.client.post(path, new URLSearchParams(values), { headers, redirect: 'manual' })
  const location = async (path: string) => {
    const response = await app.client.get(path, { redirect: 'manual' })
    assert.equal(response.status, 303, path)
    return response.headers.get('location')
  }
  return { app, fixture, page, context, post, location }
}

test('providers: list data, dialog context, saved links and posted forms', async (t) => {
  const { app, fixture, page, context, post, location } = await boot(t)

  const shown = await page(`${PROVIDERS}?lang=en`)
  assert.equal(shown.createHref, `${PROVIDERS}?lang=en&record=oauth.provider%3Anew`)
  assert.deepEqual(
    shown.list.initial.rows.map((row: Row) => [row.name, row.code, row.provision, row.state]),
    [['Okta Mẫu', 'okta', 'disabled', 'active']],
  )
  assert.equal(await location(`${PROVIDERS}/new?lang=vi`), `${PROVIDERS}?lang=vi&record=oauth.provider%3Anew`)
  assert.equal(
    await location(`${PROVIDERS}/okta?lang=vi`),
    `${PROVIDERS}?lang=vi&record=oauth.provider%3Aokta`,
  )
  assert.equal((await app.client.get(`${PROVIDERS}/missing`)).status, 404)

  const edit = await context(`${PROVIDERS}/okta/context?lang=en`)
  assert.equal(edit.data.record.redirectUri, OKTA.redirectUri)
  assert.equal(edit.data.brokered, false)
  assert.deepEqual(edit.data.permissions, { edit: true, archive: true, identities: true })
  assert.ok(edit.data.choices.companies.some((row: Row) => row.value === 'acme' && row.label === 'ACME'))
  assert.equal(edit.messages['oauth_backend.action.save'], 'Save')
  assert.ok(edit.messages['oauth.error.codeUnique'], 'a refusal reads in words')
  const fresh = (await context(`${PROVIDERS}/new/context`)).data.record
  assert.deepEqual(
    [fresh.protocol, fresh.allowLinking, fresh.autoProvision, fresh.requireVerifiedEmail, fresh.active],
    ['oidc', true, false, true, true],
  )
  assert.equal((await app.client.get(`${PROVIDERS}/missing/context`)).status, 404)

  // The old page's form, which left the return address to this site.
  const typed = { code: ' Entra ', name: 'Entra', issuer: 'https://entra.test', clientId: 'ket', active: '1' }
  assert.equal((await post(`${PROVIDERS}/new`, typed, CROSS)).status, 403)
  const taken = await post(`${PROVIDERS}/new?lang=vi`, { ...typed, code: 'okta' })
  assert.equal(taken.status, 422)
  assert.match(await taken.text(), /Mã nhà cung cấp đã tồn tại/)
  const created = await post(`${PROVIDERS}/new?lang=en`, typed)
  assert.equal(created.status, 303)
  const id = new URL(created.headers.get('location')!, 'http://ket.local').pathname.split('/').at(-1)!
  const saved = await fixture('oauth.getProvider', { id })
  assert.equal(saved.code, 'entra')
  assert.match(String(saved.redirectUri), /\/auth\/oauth\/entra\/callback$/)

  assert.equal((await post(`${PROVIDERS}/${id}/archive`, { action: 'archive' }, CROSS)).status, 403)
  assert.equal((await post(`${PROVIDERS}/${id}/archive`, { action: 'archive' })).status, 303)
  assert.equal((await fixture('oauth.getProvider', { id })).active, false)
  assert.equal((await post(`${PROVIDERS}/${id}/archive`, { action: 'restore' })).status, 303)
  assert.equal((await fixture('oauth.getProvider', { id })).active, true)
})

test('identities: the list of one provider or person, linking and unlinking', async (t) => {
  const { app, fixture, page, context, post, location } = await boot(t)
  await fixture('oauth.saveProvider', {
    ...OKTA,
    id: 'entra',
    code: 'entra',
    name: 'Entra Mẫu',
    issuer: 'https://entra.test',
    redirectUri: 'https://ket.test/auth/oauth/entra/callback',
  })
  const link = { providerId: 'okta', userId: 'clerk', subject: '00u-1', email: 'thuha@example.test' }
  assert.equal((await post(`${IDENTITIES}/new`, link, CROSS)).status, 403)
  assert.equal((await post(`${IDENTITIES}/new`, link)).status, 303)
  await fixture('oauth.linkIdentity', {
    id: 'admin-entra',
    providerId: 'entra',
    userId: 'admin',
    subject: '9',
  })

  const all = await page(`${IDENTITIES}?lang=vi`)
  assert.equal(all.narrowed, null)
  assert.deepEqual(
    all.list.initial.rows.map((row: Row) => [row.user, row.provider, row.subject, row.lastLogin]),
    [
      ['Quản trị', 'Entra Mẫu', '9', 'Chưa đăng nhập'],
      ['Thu Hà', 'Okta Mẫu', '00u-1', 'Chưa đăng nhập'],
    ],
  )
  for (const [query, name, subject] of [
    ['provider=okta', 'Okta Mẫu', '00u-1'],
    ['user=admin', 'Quản trị', '9'],
  ]) {
    const some = await page(`${IDENTITIES}?lang=vi&${query}`)
    assert.deepEqual(some.narrowed, {
      label: `Đang xem danh tính của ${name}`,
      clearHref: `${IDENTITIES}?lang=vi`,
    })
    assert.deepEqual(
      some.list.initial.rows.map((row: Row) => row.subject),
      [subject],
    )
  }

  assert.equal(
    await location(`${IDENTITIES}/new?lang=vi&provider=okta`),
    `${IDENTITIES}?lang=vi&provider=okta&record=oauth.identity%3Anew`,
  )
  const fresh = await context(`${IDENTITIES}/new/context?provider=okta&user=clerk&lang=vi`)
  assert.equal(fresh.data.record.providerId, 'okta')
  assert.equal(fresh.data.record.userId, 'clerk')
  assert.ok(fresh.data.choices.users.some((row: Row) => row.label === 'Thu Hà · clerk'))
  const held = await context(`${IDENTITIES}/admin-entra/context?lang=vi`)
  assert.equal(held.data.record.user, 'Quản trị')
  assert.equal((await app.client.get(`${IDENTITIES}/missing/context`)).status, 404)

  const conflict = await post(`${IDENTITIES}/new?lang=vi`, { ...link, userId: 'admin' })
  assert.equal(conflict.status, 422)
  assert.match(await conflict.text(), /đã liên kết với người dùng khác/)
  assert.equal((await post(`${IDENTITIES}/admin-entra/unlink`, {}, CROSS)).status, 403)
  assert.equal((await post(`${IDENTITIES}/admin-entra/unlink`, {})).status, 303)
  assert.equal((await page(`${IDENTITIES}?user=admin`)).list.initial.rows.length, 0)
})

test('the link page names what is linked, and people without the permission are refused the lists', async (t) => {
  const { app, fixture, page } = await boot(t)
  await fixture('oauth.linkIdentity', { id: 'clerk-okta', providerId: 'okta', userId: 'clerk', subject: 'c' })
  const before = (await page('/admin/oauth/link?lang=en')).providers
  assert.deepEqual(before, [
    {
      id: 'okta',
      name: 'Okta Mẫu',
      linked: false,
      startHref: before[0].startHref,
    },
  ])
  const start = new URL(before[0].startHref, 'http://ket.local')
  assert.equal(start.pathname, '/auth/oauth/okta/start')
  assert.deepEqual(
    ['mode', 'next', 'lang'].map((key) => start.searchParams.get(key)),
    ['link', '/admin/profile', 'en'],
  )

  const clerk = app.client.anonymous()
  await clerk.login({ login: 'clerk', password: 'correct horse' })
  for (const path of [
    PROVIDERS,
    IDENTITIES,
    `${PROVIDERS}/okta/context`,
    `${PROVIDERS}/new/context`,
    `${IDENTITIES}/clerk-okta/context`,
  ])
    assert.equal((await clerk.get(path)).status, 403, path)
})

test('the provider form keeps what a brokered provider fixes', () => {
  const data = (over: Partial<ProviderModalData>): { data: ProviderModalData } => ({
    data: {
      lang: 'vi',
      record: { ...OKTA, sequence: 10 },
      brokered: false,
      choices: { companies: [], roles: [] },
      permissions: { edit: true, archive: true, identities: true },
      ...over,
    },
  })
  const form = new FormData()
  for (const [name, value] of Object.entries({
    name: 'Okta',
    code: ' OKTA ',
    issuer: 'https://okta.test',
    clientId: 'ket',
    clientAuthMethod: 'client_secret_basic',
    clientSecretEnv: 'KET_SECRET',
    redirectUri: '',
    autoProvision: '1',
    defaultRoleId: 'role',
  }))
    form.set(name, value)
  const typed = providerInput(form, data({}), 'https://ket.test')
  assert.equal(typed.redirectUri, 'https://ket.test/auth/oauth/okta/callback')
  assert.deepEqual([typed.autoProvision, typed.allowLinking, typed.defaultRoleId], [true, false, 'role'])

  const kept = providerInput(
    form,
    data({ brokered: true, record: { ...OKTA, sequence: 10, protocol: 'oidc-broker' } }),
    'https://ket.test',
  )
  assert.deepEqual(
    [kept.protocol, kept.clientAuthMethod, kept.clientSecretEnv, kept.autoProvision, kept.defaultRoleId],
    ['oidc-broker', 'none', null, false, null],
  )
})
