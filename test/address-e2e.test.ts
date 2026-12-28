import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import type { PartnerPageData } from '../packages/faifosuite/src/modules/partner_backend/screens/partner/types.ts'
import type {
  CatalogsPageData,
  CountryPageData,
} from '../packages/faifosuite/src/modules/address_backend/screens/index.ts'
import { faifosuite } from '../apps/faifosuite/deployment.ts'

const boot = async (t: TestContext) => {
  const e2e = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => e2e.close())
  const scope = { company: 'acme', branches: null }
  const fixture = (name: string, input: Record<string, unknown>) =>
    e2e.fixture.call<Row>(name, input, { scope })
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'Két Việt' })
  await fixture('company.saveCompany', {
    id: 'acme',
    code: 'ACME',
    partnerId: 'acme-party',
    currency: 'VND',
  })
  await fixture('user.createUser', {
    id: 'admin',
    login: 'admin',
    password: 'correct horse',
    name: 'Administrator',
    defaultCompanyId: 'acme',
    superuser: true,
  })
  await fixture('user.grantCompany', { id: 'admin:acme', userId: 'admin', companyId: 'acme' })
  await e2e.client.login({ login: 'admin', password: 'correct horse' })
  return { e2e, fixture }
}

/** What the partner page reads: the record and its address forms (the browser renders them). */
const partnerContext = async (
  e2e: Awaited<ReturnType<typeof boot>>['e2e'],
  id: string,
  lang = 'vi',
): Promise<PartnerPageData> => {
  const response = await e2e.client.get(`/admin/partner/partners/${id}/context?lang=${lang}`)
  assert.equal(response.status, 200)
  return ((await response.json()) as { data: PartnerPageData }).data
}

test('address HTTP: trusted settings route installs VN while generic transport hides installer', async (t) => {
  const { e2e } = await boot(t)
  const before = await e2e.client.get('/admin/addresses', { headers: { accept: 'text/html' } })
  assert.equal(before.status, 200)
  assert.match(await before.text(), /Sẵn sàng cài/)
  // Without a catalog the address dialog has no province to offer and says why.
  const partnerBefore = await partnerContext(e2e, 'acme-party')
  assert.deepEqual(partnerBefore.addresses.props['']?.provinces, [])
  assert.match(
    partnerBefore.addresses.props['']?.labels.catalogMissing ?? '',
    /Catalog địa giới chưa được cài/,
  )

  const hidden = await e2e.client.request('/_ket/fn/address.installCatalog', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ countryCode: 'VN' }),
  })
  assert.equal(hidden.status, 400)
  assert.equal(((await hidden.json()) as { code: string }).code, 'E_FUNCTION_INTERNAL')

  const installed = await e2e.client.post(
    '/admin/addresses/VN/install',
    new URLSearchParams({ action: '2025-07-01' }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(installed.status, 303)
  assert.equal(installed.headers.get('location'), '/admin/addresses/VN')

  const catalog = await e2e.client.get('/admin/addresses')
  const catalogHtml = await catalog.text()
  assert.match(catalogHtml, /Đang hoạt động/)
  assert.match(catalogHtml, /3355/)
  const roots = await e2e.client.get('/admin/addresses/VN')
  const rootsHtml = await roots.text()
  assert.match(rootsHtml, /Hà Nội/)
  assert.match(rootsHtml, /Thành phố trực thuộc trung ương/)
  assert.doesNotMatch(rootsHtml, /address_backend\.[A-Za-z]/)
})

test('address HTTP: the pages answer the client router and only who manages catalogs', async (t) => {
  const { e2e, fixture } = await boot(t)
  const data = async <Data>(path: string) => {
    const response = await e2e.client.get(path, { headers: { 'x-faifosuite-page': 'data-v1' } })
    assert.equal(response.status, 200)
    return (await response.json()) as { data: Data; messages: Record<string, object> }
  }
  const install = (country: string, headers: Record<string, string> = {}, version = '2025-07-01') =>
    e2e.client.post(`/admin/addresses/${country}/install`, new URLSearchParams({ action: version }), {
      headers: { 'content-type': 'application/x-www-form-urlencoded', ...headers },
      redirect: 'manual',
    })

  const list = await data<CatalogsPageData>('/admin/addresses?lang=vi')
  assert.equal(list.data.rows[0]?.href, '/admin/addresses/VN?lang=vi')
  assert.match(list.data.searchBar ?? '', /data-island="backend\.search-filter"/)

  assert.equal((await install('VN', { origin: 'https://elsewhere.test' })).status, 403)
  const refused = await install('VN', {}, '1900-01-01')
  assert.equal(refused.status, 303)
  assert.equal(refused.headers.get('location'), '/admin/addresses/VN?error=bundleInvalid')
  const page = await e2e.client.get('/admin/addresses/VN?error=bundleInvalid&lang=vi')
  assert.match(await page.text(), /Gói dữ liệu địa chỉ không hợp lệ/)
  assert.equal((await e2e.client.get('/admin/addresses/ZZ')).status, 404)

  assert.equal((await install('VN')).status, 303)
  const roots = await data<CountryPageData>('/admin/addresses/VN?lang=vi')
  assert.ok('address.kind.municipality' in roots.messages.vi!)
  const [first] = roots.data.divisions
  const children = await data<CountryPageData>(first!.href)
  assert.equal(children.data.parentName, first!.officialName)
  assert.equal(children.data.backHref, '/admin/addresses/VN?lang=vi')
  assert.ok(children.data.divisions.length > 0)

  // The search bar finds an installed catalogue by the state it is kept in.
  const searched = '/admin/addresses?q=active&lang=vi'
  const found = await data<CatalogsPageData>(searched)
  assert.deepEqual(
    found.data.rows.map(({ countryCode }) => countryCode),
    ['VN'],
  )
  assert.equal((await data<CatalogsPageData>('/admin/addresses?q=vang-mat&lang=vi')).data.noMatch, true)
  // The name the list shows is found in the reader's language.
  assert.equal((await data<CatalogsPageData>('/admin/addresses?q=Vi%E1%BB%87t&lang=vi')).data.rows.length, 1)
  assert.equal((await data<CatalogsPageData>('/admin/addresses?q=Vietnam&lang=en')).data.rows.length, 1)

  // The searched list stays the way back through every level of the country and through an install.
  const returnOf = (href: string) => new URL(href, 'http://ket.local').searchParams.get('returnTo')
  const opened = await data<CountryPageData>(found.data.rows[0]!.href)
  assert.equal(opened.data.backHref, searched)
  const level = await data<CountryPageData>(opened.data.divisions[0]!.href)
  assert.equal(returnOf(level.data.backHref), searched)
  assert.equal((await data<CountryPageData>(level.data.backHref)).data.backHref, searched)
  assert.equal(returnOf(opened.data.installAction), searched)
  const again = await e2e.client.post(opened.data.installAction, new URLSearchParams({ action: 'none' }), {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    redirect: 'manual',
  })
  assert.equal(returnOf(again.headers.get('location')!), searched)
  // Another list, another site or another scope is no way back.
  for (const elsewhere of [
    '/admin/users?q=active&lang=vi',
    '//elsewhere.test/admin/addresses?q=a',
    '/admin/addresses?q=active&lang=en',
  ])
    assert.equal(
      (await data<CountryPageData>(`/admin/addresses/VN?lang=vi&returnTo=${encodeURIComponent(elsewhere)}`))
        .data.backHref,
      '/admin/addresses?lang=vi',
    )

  await fixture('user.createUser', {
    id: 'reader',
    login: 'reader',
    password: 'correct horse',
    name: 'Reader',
    defaultCompanyId: 'acme',
  })
  await fixture('user.grantCompany', { id: 'reader:acme', userId: 'reader', companyId: 'acme' })
  await e2e.client.login({ login: 'reader', password: 'correct horse' })
  assert.equal((await e2e.client.get('/admin/addresses')).status, 403)
  assert.equal((await e2e.client.get('/admin/addresses/VN')).status, 403)
  assert.equal((await install('VN')).status, 403)
})

test('address HTTP: partner form renders and submits the Vietnam cascading selector', async (t) => {
  const { e2e, fixture } = await boot(t)
  await fixture('address.installCatalog', { countryCode: 'VN' })
  await fixture('partner.savePartner', { id: 'customer', kind: 'company', name: 'Công ty Minh An' })
  const saved = await e2e.client.post(
    '/admin/partner/partners/customer/addresses',
    new URLSearchParams({
      use: 'delivery',
      street1: '12 Nguyễn Huệ',
      countryId: 'VN',
      divisionId: 'VN:2025-07-01:10101003',
      isDefault: '1',
    }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(saved.status, 303)

  const partner = await partnerContext(e2e, 'customer')
  const address = partner.record.addresses[0]!
  assert.equal(address.street1, '12 Nguyễn Huệ')
  assert.match(address.oneLine ?? '', /Phường Ba Đình/)
  assert.equal(partner.addresses.form, 'partner.address-form')
  const props = partner.addresses.props[address.id]!
  assert.equal(props.action, `/admin/partner/partners/customer/addresses/${address.id}?lang=vi`)
  assert.ok(props.provinces.some((row) => row.id === props.provinceId))
  assert.ok(props.divisions.some((row) => row.id === 'VN:2025-07-01:10101003'))

  // The island asks for JSON: a refusal comes back by field, in the reader's language.
  const refused = await e2e.client.request('/admin/partner/partners/customer/addresses?lang=vi', {
    method: 'POST',
    headers: { accept: 'application/json', 'content-type': 'application/json' },
    body: JSON.stringify({ use: 'delivery', street1: '', countryId: 'VN' }),
  })
  assert.equal(refused.status, 422)
  const { issues } = (await refused.json()) as { issues: { field: string; message: string }[] }
  assert.ok(issues.length)
  assert.doesNotMatch(JSON.stringify(issues), /\.error\./)

  // The same new address sent twice under one id is one address.
  const id = '11111111-1111-4111-8111-111111111111'
  for (let attempt = 0; attempt < 2; attempt++) {
    const sent = await e2e.client.request('/admin/partner/partners/customer/addresses?lang=vi', {
      method: 'POST',
      headers: { accept: 'application/json', 'content-type': 'application/json' },
      body: JSON.stringify({
        id,
        use: 'invoice',
        street1: '5 Tràng Tiền',
        countryId: 'VN',
        divisionId: 'VN:2025-07-01:10101003',
      }),
    })
    assert.equal(sent.status, 200)
    assert.deepEqual(await sent.json(), { ok: true, id })
  }
  assert.equal((await partnerContext(e2e, 'customer')).record.addresses.length, 2)

  const english = await partnerContext(e2e, 'customer', 'en')
  assert.equal(english.addresses.props['']?.labels.province, 'Province/City')
})
