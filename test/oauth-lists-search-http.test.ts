// The search-filter bar over the sign-in provider lists.
//
// Providers and linked identities are complete collections the routes already
// hold, so what is worth proving over real HTTP is that the bar's URL narrows
// them, that an archived provider stays out of the way until asked for, and that
// a favourite survives a round trip.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'

const PROVIDERS = '/admin/oauth/providers'

const provider = (id: string, code: string, name: string, issuer: string) => ({
  id,
  code,
  name,
  protocol: 'oidc',
  issuer,
  clientId: 'ket-client',
  clientAuthMethod: 'none',
  scopes: 'openid profile email',
  redirectUri: `https://ket.test/auth/oauth/${code}/callback`,
  allowedAlgorithms: 'RS256',
  allowLinking: true,
  autoProvision: true,
  requireVerifiedEmail: true,
  defaultCompanyId: 'acme',
  active: true,
})

const boot = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'acme', branch: 'root:acme', branches: ['root:acme'] }
  const fixture = (name: string, input: Record<string, unknown>) =>
    app.fixture.call<Row>(name, input, { scope })
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' })
  await fixture('user.createUser', {
    id: 'admin',
    login: 'admin',
    password: 'correct horse',
    name: 'Administrator',
    defaultCompanyId: 'acme',
    superuser: true,
  })
  await fixture('user.grantCompany', { id: 'admin:acme', userId: 'admin', companyId: 'acme' })
  await app.client.login({ login: 'admin', password: 'correct horse' })
  await fixture('oauth.saveProvider', provider('one', 'okta', 'Okta Mẫu', 'https://okta.test'))
  await fixture('oauth.saveProvider', provider('two', 'entra', 'Entra Mẫu', 'https://entra.test'))
  return app
}

/** The names of the rows a list address shows, as the client page reads them. */
const names = async (app: Awaited<ReturnType<typeof boot>>, path: string): Promise<unknown[]> => {
  const response = await app.client.get(path, { headers: { 'x-faifosuite-page': 'data-v1' } })
  assert.equal(response.status, 200)
  const { data } = (await response.json()) as { data: { list: { initial: { rows: Row[] } } } }
  return data.list.initial.rows.map((row) => row.name)
}

test('oauth providers HTTP: the bar narrows the list and keeps archived out of the way', async (t) => {
  const app = await boot(t)
  const direct = await app.client.get(`${PROVIDERS}?lang=vi`)
  assert.equal(direct.status, 200)
  assert.match(await direct.text(), /data-island="backend\.row-list-controls"/)

  assert.deepEqual(await names(app, `${PROVIDERS}?lang=vi`), ['Entra Mẫu', 'Okta Mẫu'])
  assert.deepEqual(await names(app, `${PROVIDERS}?lang=vi&q=entra`), ['Entra Mẫu'])

  await app.client.call('oauth.archiveProvider', { id: 'two', active: false })
  assert.deepEqual(await names(app, `${PROVIDERS}?lang=vi`), ['Okta Mẫu'])
  assert.deepEqual(await names(app, `${PROVIDERS}?lang=vi&archived=1`), ['Entra Mẫu', 'Okta Mẫu'])
})

test('oauth lists HTTP: the bar applies and saves searches through the shared functions', async (t) => {
  const app = await boot(t)
  const returnTo = `${PROVIDERS}?lang=vi`

  const applied = await app.client.call<{ href: string }>('oauth_backend.applySearchFilter', {
    listKey: 'oauth.providers',
    returnTo,
    query: 'okta',
    facets: [{ id: 'preset:autoProvision', type: 'filter', label: 'Auto' }],
    groupBy: ['autoProvision'],
    customFilters: [],
  })
  const href = new URL(applied.value.href, 'http://ket.local')
  assert.equal(href.pathname, PROVIDERS)
  assert.equal(href.searchParams.get('q'), 'okta')
  assert.deepEqual(href.searchParams.getAll('preset'), ['autoProvision'])
  assert.deepEqual(href.searchParams.getAll('group'), ['autoProvision'])

  const favorite = await app.client.call<{ id: string }>('oauth_backend.saveSearchFavorite', {
    name: 'Nhà cung cấp tự tạo tài khoản',
    isDefault: true,
    state: {
      listKey: 'oauth.providers',
      returnTo,
      facets: [{ id: 'preset:autoProvision', type: 'filter', label: 'Auto' }],
      groupBy: [],
      customFilters: [],
    },
  })
  assert.match(await (await app.client.get(returnTo)).text(), /Nhà cung cấp tự tạo tài khoản/)
  await app.client.call('oauth_backend.deleteSearchFavorite', {
    listKey: 'oauth.providers',
    id: favorite.value.id,
  })
  assert.doesNotMatch(await (await app.client.get(returnTo)).text(), /Nhà cung cấp tự tạo tài khoản/)
})
