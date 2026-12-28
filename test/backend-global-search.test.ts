import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'

test('global search requires authentication, keeps native URLs and enforces record permissions', async (t) => {
  const app = await createTestDeployment(faifosuite)
  t.after(() => app.close())
  const fixture = (fn: string, input: Record<string, unknown>) =>
    app.fixture.call(fn, input, { scope: { company: 'search-co', branches: null } })
  await fixture('partner.savePartner', { id: 'search-co-partner', kind: 'company', name: 'Search company' })
  await fixture('company.saveCompany', { id: 'search-co', partnerId: 'search-co-partner', currency: 'VND' })
  for (const [id, superuser] of [
    ['search-admin', true],
    ['search-restricted', false],
  ] as const) {
    await fixture('partner.savePartner', { id, kind: 'person', name: id })
    await fixture('user.createUser', {
      id,
      partnerId: id,
      login: id,
      password: 'search-test-password',
      name: id,
      defaultCompanyId: 'search-co',
      superuser,
    })
    await fixture('user.grantCompany', { id: `${id}:co`, userId: id, companyId: 'search-co' })
  }
  await fixture('uom.saveUnit', { id: 'unit-search', name: 'Unit', relativeFactor: '1' })
  await fixture('product.saveTemplate', {
    id: 'needle-product',
    name: 'Needle <product>',
    type: 'goods',
    uomId: 'unit-search',
    listPrice: '100',
  })
  const anon = await app.client.get('/admin/search?q=Needle', {
    redirect: 'manual',
    headers: { accept: 'text/html' },
  })
  assert.equal(anon.status, 303)
  await app.client.login({ login: 'search-admin', password: 'search-test-password' })
  const response = await app.client.get('/admin/search?q=Needle&lang=vi')
  assert.equal(response.status, 200)
  const html = await response.text()
  const sidebar = (page: string) =>
    page.match(/<aside data-ui="app-sidebar"(?: class="[^"]*")?>[\s\S]*?<\/aside>/u)?.[0]
  const legacyMenu = await (
    await app.client.get('/admin/search?q=Needle&lang=vi&menu=nonexistent-menu')
  ).text()
  assert.ok(sidebar(html))
  assert.equal(sidebar(legacyMenu), sidebar(html), 'retired menu query cannot silently narrow navigation')
  for (const [locale, label] of [
    ['vi', 'Kết quả — cuộn ngang để xem thêm cột'],
    ['en', 'Results — scroll horizontally for more columns'],
  ]) {
    const partners = await (await app.client.get(`/admin/partner/partners?lang=${locale}`)).text()
    assert.ok(
      partners.includes(`tabindex="0" role="region" aria-label="${label}"`),
      partners.match(/role="region"[^>]+/)?.[0] ?? 'Missing table region',
    )
  }
  assert.match(html, /Needle &lt;product&gt;/)
  assert.match(html, /href="\/admin\/product\/templates\/needle-product\?lang=vi"/)
  assert.match(html, /data-ui="global-search-input"[^>]*value="Needle"/)
  const empty = await (await app.client.get('/admin/search?lang=vi')).text()
  assert.doesNotMatch(empty, /Needle &lt;product&gt;/)
  const menu = await (await app.client.get('/admin/search?q=san%20pham&lang=vi')).text()
  assert.match(menu, /data-ui="nav-item"[^>]*href="\/admin\/product\/templates\?lang=vi"/)
  const restricted = app.client.anonymous()
  await restricted.login({ login: 'search-restricted', password: 'search-test-password' })
  const forbidden = await (await restricted.get('/admin/search?q=Needle&lang=vi')).text()
  assert.doesNotMatch(forbidden, /Needle &lt;product&gt;|admin\/product\/templates\/needle-product/)

  // The client view reads the same results, under the same permissions, from the same address.
  type Section = { id: string; items: { label: string; href: string }[] }
  const DATA = { headers: { 'x-faifosuite-page': 'data-v1' } }
  const sections = async (client: typeof restricted, query: string) => {
    const response = await client.get(`/admin/search?q=${query}&lang=vi`, DATA)
    assert.equal(response.status, 200)
    assert.match(response.headers.get('cache-control') ?? '', /no-store/)
    return ((await response.json()) as { data: { sections: Section[] } }).data.sections
  }
  assert.deepEqual((await sections(app.client, 'Needle')).find(({ id }) => id === 'products')?.items, [
    { label: 'Needle <product>', href: '/admin/product/templates/needle-product?lang=vi' },
  ])
  assert.ok(!(await sections(restricted, 'Needle')).some(({ id }) => id === 'products'))
  const refused = await app.client.anonymous().get('/admin/search?q=Needle', { ...DATA, redirect: 'manual' })
  assert.equal(refused.status, 401)

  type Settings = Record<'business' | 'system', { links: { href: string }[] }[]>
  const settings = async (client: typeof restricted) => {
    const response = await client.get('/admin/settings?lang=vi', DATA)
    assert.equal(response.status, 200)
    const { business, system } = ((await response.json()) as { data: Settings }).data
    return [...business, ...system].flatMap(({ links }) => links.map(({ href }) => href))
  }
  assert.ok((await settings(app.client)).includes('/admin/roles?lang=vi'))
  assert.ok(!(await settings(restricted)).includes('/admin/roles?lang=vi'))
  const page = await (await app.client.get('/admin/settings?lang=vi')).text()
  assert.match(page, /id="backend-settings-help"/)
  assert.match(page, /data-ui="settings-directory-link"[^>]*href="\/admin\/roles\?lang=vi"/)
})
