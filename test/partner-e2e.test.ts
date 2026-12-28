import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import type { RowListAnswer } from '../packages/faifosuite/src/modules/backend/row-list-read.ts'
import type { PartnerPageData } from '../packages/faifosuite/src/modules/partner_backend/screens/partner/types.ts'
import { faifosuite } from '../apps/faifosuite/deployment.ts'

async function bootPartner(t: TestContext) {
  const e2e = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => e2e.close())
  const scope = { company: 'acme', branches: null }
  const fixture = (name: string, input: Record<string, unknown>) => e2e.fixture.call(name, input, { scope })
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
  await e2e.client.login({ login: 'admin', password: 'correct horse' })
  return {
    e2e,
    call: <T = unknown>(name: string, input: Record<string, unknown> = {}) => e2e.client.call<T>(name, input),
    /** What the list's islands read for one address of the directory. */
    read: async (href: string) => {
      const lang = new URL(href, 'http://ket.test').searchParams.get('lang') ?? 'vi'
      const response = await e2e.client.request(`/admin/partner/partners/read?lang=${lang}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ href }),
      })
      assert.equal(response.status, 200, href)
      return ((await response.json()) as { value: RowListAnswer }).value
    },
    /** What the partner page reads: the browser renders the record from it. */
    context: async (id: string, query = 'lang=vi') => {
      const response = await e2e.client.get(`/admin/partner/partners/${id}/context?${query}`)
      assert.equal(response.status, 200, id)
      return (await response.json()) as { data: PartnerPageData; messages: Record<string, string> }
    },
  }
}

test('partner-e2e: directory, defaults, roles and accounting bridge cross real HTTP', async (t) => {
  const { e2e, call, read, context } = await bootPartner(t)
  await call('partner.savePartner', {
    id: 'customer',
    kind: 'company',
    name: 'Công ty Minh An',
    vat: '0101234567',
    email: 'hello@minhan.example',
    phone: '0909000123',
  })
  await call('partner.grantRole', { id: 'customer-role', partnerId: 'customer', role: 'customer' })
  await call('partner.saveAddress', {
    id: 'invoice-address',
    partnerId: 'customer',
    use: 'invoice',
    street: '12 Nguyễn Huệ',
    city: 'Thành phố Hồ Chí Minh',
    country: 'VN',
    isDefault: true,
  })
  await call('partner.saveTerms', { id: 'customer-terms', partnerId: 'customer', creditLimit: '50000000' })
  await call('account.saveAccount', {
    id: 'receivable',
    code: '131',
    name: 'Phải thu khách hàng',
    accountType: 'asset_receivable',
  })
  await call('account.saveAccount', {
    id: 'payable',
    code: '331',
    name: 'Phải trả nhà cung cấp',
    accountType: 'liability_payable',
  })
  await call('account.saveAccount', {
    id: 'bank',
    code: '1121',
    name: 'Ngân hàng',
    accountType: 'asset_cash',
  })
  await call('account.savePaymentTerm', { id: 'net30', name: '30 ngày' })
  const wrongAccount = (
    await call<Row>('account_partner.saveAccountingTerms', {
      id: 'wrong-accounting',
      partnerId: 'customer',
      receivableAccountId: 'bank',
    })
  ).value
  assert.equal(wrongAccount.ok, false)
  assert.match(JSON.stringify(wrongAccount.errors), /account_partner\.error\.accountType/)
  assert.deepEqual(
    (
      await call<Row>('account_partner.saveAccountingTerms', {
        id: 'customer-accounting',
        partnerId: 'customer',
        paymentTermId: 'net30',
        receivableAccountId: 'receivable',
        payableAccountId: 'payable',
      })
    ).value,
    { ok: true, id: 'customer-terms' },
  )

  assert.deepEqual((await call<Row>('partner.archivePartners', { ids: [], active: false })).value, {
    ok: false,
    errors: [{ field: 'ids', code: 'partner.error.invalid' }],
  })
  assert.deepEqual(
    (await call<Row>('partner.archivePartners', { ids: ['customer', 'customer'], active: false })).value,
    { ok: true, updated: 1 },
  )
  assert.deepEqual((await call<Row>('partner.archivePartners', { ids: ['customer'], active: true })).value, {
    ok: true,
    updated: 1,
  })
  assert.deepEqual(
    (
      await call<{ href: string }>('partner_backend.applyFilter', {
        lang: 'en',
        cols: 'id',
        facets: [
          { id: 'search:old', type: 'field', label: 'old query' },
          { id: 'customer', type: 'filter', label: 'Customers' },
          { id: 'supplier', type: 'filter', label: 'Suppliers' },
          { id: 'kind', type: 'groupBy', label: 'Partner type' },
          { id: 'state', type: 'groupBy', label: 'Status' },
          { id: 'search:new', type: 'field', label: 'new query' },
        ],
      })
    ).value,
    {
      href: '/admin/partner/partners?q=new+query&role=supplier&groupBy=state&lang=en&cols=id',
    },
    'filter navigation preserves locale and columns and applies the newest replacement facet',
  )

  const pages: Array<[string, RegExp]> = [
    ['/admin/partner/partners', /data-ui="list-page"/],
    ['/admin/partner/partners?role=customer', /Khách hàng/],
    ['/admin/partner/partners/new', /Tạo đối tác/],
    ['/admin/partner/partners/customer', /Công ty Minh An/],
    ['/admin/partner/partners/customer/accounting', /Phải thu khách hàng/],
  ]
  for (const [path, expected] of pages) {
    const response = await e2e.client.get(path, { headers: { accept: 'text/html' } })
    assert.equal(response.status, 200, path)
    const html = await response.text()
    assert.match(html, expected, path)
    // Every real message key under these two modules is at least two segments
    // deep (`screen.title`, `filter.customers`, …), so this only ever matches an
    // unresolved `_('…')` call. A single segment doesn't leak translation text —
    // it's `partner_backend.applyFilter`, `search-filter`'s own RPC identifier,
    // legitimately serialized into the island's `data-props`.
    assert.doesNotMatch(html, /(?:partner|account_partner)_backend\.[A-Za-z]+\.[A-Za-z]/, path)
  }

  const partnerList = await (
    await e2e.client.get('/admin/partner/partners', { headers: { accept: 'text/html' } })
  ).text()
  assert.match(partnerList, /data-ket-slot="backend\.topbar"/)
  assert.doesNotMatch(partnerList, /data-ui="topbar"/)
  assert.match(partnerList, /data-ui="list-page"/)
  assert.match(
    partnerList,
    /data-ui="list-page-title-row"[\s\S]*?data-ui="list-page-actions"[\s\S]*?data-ui="action"[^>]*href="\/admin\/partner\/partners\/new"/,
  )
  // The islands read the rows: the document holds the page around them.
  const directory = await read('/admin/partner/partners?lang=vi')
  assert.equal(directory.total, 2)
  assert.equal(directory.summary, '2 đối tác')
  assert.ok(directory.rows.some((row) => row.name === 'Công ty Minh An' && row.state === 'active'))
  // Names, emails and phones are searched, and the total counts the same partners as the rows.
  for (const words of ['Minh An', 'hello@minhan.example', '0909 000 123']) {
    const found = await read(`/admin/partner/partners?q=${encodeURIComponent(words)}&lang=vi`)
    assert.deepEqual([found.total, found.rows.map((row) => row.id)], [1, ['customer']], words)
  }
  const nothing = await read('/admin/partner/partners?q=khong-co&lang=vi')
  assert.deepEqual([nothing.total, nothing.isEmpty], [0, false], 'no result is not an empty directory')
  // A supplier list says how many suppliers there are, here none; the directory still holds others.
  assert.equal((await read('/admin/partner/partners?role=supplier&lang=vi')).isEmpty, false)
  const byKind = await read('/admin/partner/partners?groupBy=kind&lang=vi')
  assert.deepEqual(
    byKind.groups?.map((group) => [group.id, group.count, group.rows?.length ?? 0]),
    [
      ['company', 2, 2],
      ['person', 0, 0],
    ],
  )
  const folded = await read('/admin/partner/partners?groupBy=kind&closed=company&lang=vi')
  assert.equal(folded.groups?.[0]?.open, false)
  // Since the collection controls moved into ListPage, bulk actions share the
  // identity band with Create rather than sitting in a strip under the toolbar.
  assert.match(
    partnerList,
    /data-ui="list-page-tools"[\s\S]*?data-ui="bulk-form"[^>]*action="\/admin\/partner\/partners\/bulk"/,
  )
  // The old customers/suppliers/archived tab strip is gone — `search-filter`'s
  // filter menu and facet chips (checked above) are the one surface now.
  assert.doesNotMatch(partnerList, /data-ui="tabs"/)
  assert.doesNotMatch(partnerList, /data-ui="partner-list-layout"/)
  assert.doesNotMatch(partnerList, /data-ui="partner-stat-grid"/)
  assert.doesNotMatch(partnerList, /data-page-frame="true"/)
  const partnerControls = partnerList.slice(
    partnerList.indexOf('data-ui="list-page-controls"'),
    partnerList.indexOf('data-ui="list-page-body"'),
  )
  assert.doesNotMatch(partnerControls, /data-ui="bulk-form"/)
  // Notifications is a sidebar app of its own: what reached me, what I have to do,
  // then what went out. Inbound mail is configuration and stays out of the list.
  const notifications = ['/admin/inbox', '/admin/activities', '/admin/outbox'].map((path) =>
    partnerList.search(new RegExp(`data-ui="navigation-item"[^>]+href="${path}"`)),
  )
  assert.ok(
    notifications.every((at, index) => at > 0 && (index === 0 || at > notifications[index - 1]!)),
    JSON.stringify(notifications),
  )
  assert.doesNotMatch(partnerList, /data-ui="navigation-item"[^>]+href="\/admin\/inbound-email"/)

  const partner = await context('customer')
  assert.equal(partner.data.record.name, 'Công ty Minh An')
  assert.match(partner.data.record.addresses[0]?.oneLine ?? '', /12 Nguyễn Huệ/)
  assert.deepEqual(partner.data.roles, ['customer'])
  assert.deepEqual(partner.data.permissions, {
    save: true,
    grant: true,
    revoke: true,
    archive: true,
    address: true,
    terms: true,
  })
  assert.equal(Number(partner.data.terms?.creditLimit), 50000000)
  assert.equal(partner.data.terms?.creditLimitText, '50.000.000')
  assert.ok(partner.data.collaboration.some((entry) => entry.island === 'mail.chatter'))
  const headerActions = partner.data.actions.join('')
  assert.match(
    headerActions,
    /href="\/admin\/crm\/cases\/new\?kind=lead&amp;partnerId=customer&amp;lang=vi"[\s\S]*?Tạo lead/,
  )
  assert.match(headerActions, /href="\/admin\/partner\/partners\/customer\/accounting\?lang=vi"/)
  assert.doesNotMatch(headerActions, /_backend\./)
  assert.equal((await e2e.client.get('/admin/partner/partners/missing/context')).status, 404)
  assert.equal((await e2e.client.get('/admin/partner/partners/missing')).status, 404)

  // The lead form opens on the customer it was started from; the CRM's read tests check what it fills in.
  const leadResponse = await e2e.client.get('/admin/crm/cases/new?kind=lead&partnerId=customer&lang=vi')
  assert.equal(leadResponse.status, 200)
  assert.equal(new URL(leadResponse.url).pathname, '/admin/crm/cases/new')
  assert.ok(
    (await leadResponse.text()).includes(
      '&quot;query&quot;:&quot;screen=lead-new&amp;kind=lead&amp;partnerId=customer&amp;lang=vi&quot;',
    ),
  )

  const accountingForm = await (
    await e2e.client.get('/admin/partner/partners/customer/accounting?lang=vi')
  ).text()
  assert.match(accountingForm, /data-ui="modal-layer"(?: class="[^"]*")? data-route-modal="true"/)
  assert.match(accountingForm, /id="partner-accounting-terms-form"/)
  assert.match(accountingForm, /data-ui="form-actions"[\s\S]*?type="submit"/)
  assert.match(accountingForm, /action="\/admin\/partner\/partners\/customer\/accounting\?lang=vi"/)
  assert.match(accountingForm, /href="\/admin\/partner\/partners\/customer\?lang=vi"/)
  assert.match(accountingForm, /name="paymentTermId"[\s\S]*?value="net30" selected="true"/)
  assert.match(accountingForm, /name="receivableAccountId"[\s\S]*?value="receivable" selected="true"/)
  assert.match(accountingForm, /name="payableAccountId"[\s\S]*?value="payable" selected="true"/)
  assert.match(accountingForm, /data-island="partner\.partner-page"/)
  assert.doesNotMatch(accountingForm, /data-ui="record-workspace"/)

  const englishAccountingForm = await (
    await e2e.client.get('/admin/partner/partners/customer/accounting?lang=en')
  ).text()
  assert.match(englishAccountingForm, /Accounting · Công ty Minh An/)
  assert.match(englishAccountingForm, /action="\/admin\/partner\/partners\/customer\/accounting\?lang=en"/)
  assert.match(englishAccountingForm, /href="\/admin\/partner\/partners\/customer\?lang=en"/)

  const rejectedAccounting = await e2e.client.post(
    '/admin/partner/partners/customer/accounting?lang=vi',
    new URLSearchParams({
      paymentTermId: 'net30',
      receivableAccountId: 'bank',
      payableAccountId: 'payable',
    }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(rejectedAccounting.status, 200)
  const rejectedAccountingHtml = await rejectedAccounting.text()
  assert.match(rejectedAccountingHtml, /receivableAccountId: Loại tài khoản không phù hợp/)
  assert.match(rejectedAccountingHtml, /value="receivable" selected="true"/)

  const refusedAccounting = await e2e.client.post(
    '/admin/partner/partners/customer/accounting?lang=en',
    new URLSearchParams({
      paymentTermId: 'net30',
      receivableAccountId: 'receivable',
      payableAccountId: 'payable',
    }),
    {
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'https://cross-site.example',
      },
      redirect: 'manual',
    },
  )
  assert.equal(refusedAccounting.status, 403)

  const savedAccounting = await e2e.client.post(
    '/admin/partner/partners/customer/accounting?lang=en',
    new URLSearchParams({
      paymentTermId: 'net30',
      receivableAccountId: 'receivable',
      payableAccountId: 'payable',
    }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(savedAccounting.status, 303)
  assert.equal(savedAccounting.headers.get('location'), '/admin/partner/partners/customer?lang=en')

  // The page's own commands: the profile, then each role that changed.
  await call('partner.savePartner', {
    id: 'customer',
    name: 'Công ty Minh An',
    kind: 'company',
    vat: '0101234567',
    email: 'hello@minhan.example',
  })
  await call('partner.revokeRole', { partnerId: 'customer', role: 'customer' })
  await call('partner.grantRole', { id: 'customer-supplier', partnerId: 'customer', role: 'supplier' })
  await call('partner.grantRole', { id: 'customer-employee', partnerId: 'customer', role: 'employee' })
  const partnerWithRoles = await call<{ roles: Array<{ role: string }> }>('partner.getPartner', {
    id: 'customer',
  })
  assert.deepEqual(partnerWithRoles.value.roles.map((entry) => entry.role).sort(), ['employee', 'supplier'])

  const blank = await context('new')
  assert.deepEqual(blank.data.roles, ['customer'])
  assert.match(blank.data.draftId, /^[0-9a-f-]{36}$/)
  assert.deepEqual((await context('new', 'lang=vi&role=supplier')).data.roles, ['supplier'])
  assert.deepEqual((await context('new', 'lang=vi&role=unknown')).data.roles, ['customer'])
  // The page saves through its commands: the old form addresses take no POST any more.
  for (const path of ['new', 'customer', 'customer/roles', 'customer/archive', 'customer/terms']) {
    const response = await e2e.client.post(
      `/admin/partner/partners/${path}`,
      new URLSearchParams({ name: 'Không lưu', kind: 'company' }),
      { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
    )
    assert.ok([404, 405].includes(response.status), `${path} ${response.status}`)
  }
  assert.equal((await context('customer')).data.record.name, 'Công ty Minh An')

  const legacyEdit = await e2e.client.get('/admin/partner/partners/customer/edit?lang=vi', {
    redirect: 'manual',
  })
  assert.equal(legacyEdit.status, 303)
  assert.equal(legacyEdit.headers.get('location'), '/admin/partner/partners/customer?lang=vi')

  const keptSearch = await read('/admin/partner/partners?role=customer&archived=1&lang=en')
  const chips = (keptSearch.search as { facets: { type: string; label: string }[] }).facets
  assert.deepEqual(
    chips.map((chip) => [chip.type, chip.label]),
    [
      ['filter', 'Customers'],
      ['filter', 'Include archived'],
    ],
  )

  const english = await e2e.client.get('/admin/partner/partners?lang=en', {
    headers: { accept: 'text/html' },
  })
  assert.equal(english.status, 200)
  assert.match(await english.text(), /Partner directory|Partners/)

  const bulkArchived = await e2e.client.post(
    '/admin/partner/partners/bulk?lang=en',
    new URLSearchParams({
      action: 'archive',
      'selected.customer': '1',
      returnTo: '/admin/partner/partners?role=customer&lang=en',
    }),
    {
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      redirect: 'manual',
    },
  )
  assert.equal(bulkArchived.status, 303)
  assert.equal(bulkArchived.headers.get('location'), '/admin/partner/partners?role=customer&lang=en')
  const names = async (href: string) => (await read(href)).rows.map((row) => row.name)
  assert.ok(!(await names('/admin/partner/partners?lang=en')).includes('Công ty Minh An'))
  assert.ok((await names('/admin/partner/partners?archived=1&lang=en')).includes('Công ty Minh An'))
  const archivedDirectory = await (await e2e.client.get('/admin/partner/partners?archived=1&lang=en')).text()
  assert.match(archivedDirectory, /Restore selected/)
  const bulkRestored = await e2e.client.post(
    '/admin/partner/partners/bulk?lang=en',
    new URLSearchParams({
      action: 'restore',
      'selected.customer': '1',
      returnTo: '/admin/partner/partners?archived=1&lang=en',
    }),
    {
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      redirect: 'manual',
    },
  )
  assert.equal(bulkRestored.status, 303)
  assert.ok((await names('/admin/partner/partners?lang=en')).includes('Công ty Minh An'))
  const refusedBulk = await e2e.client.post(
    '/admin/partner/partners/bulk',
    new URLSearchParams({ action: 'archive', 'selected.customer': '1' }),
    {
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'https://cross-site.example',
      },
      redirect: 'manual',
    },
  )
  assert.equal(refusedBulk.status, 403)

  await call('partner.archivePartner', { id: 'customer', active: false })
  assert.ok(!(await names('/admin/partner/partners?lang=en')).includes('Công ty Minh An'))
  assert.equal((await context('customer')).data.record.active, false)
  const byState = await read('/admin/partner/partners?groupBy=state&lang=en')
  assert.deepEqual(
    byState.groups?.map((group) => [group.id, group.label, group.count]),
    [
      ['active', 'Active', 1],
      ['archived', 'Archived', 1],
    ],
  )
  await call('partner.archivePartner', { id: 'customer', active: true })
})
