import { withoutGlobalSearchDialog } from './helpers/shell.ts'
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { tableNameFor, type Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { seedAccountingTestFixture } from './accounting-test-fixture.ts'

const bootDefaults = async (t: TestContext, { seed = true } = {}) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'acme', branches: null }
  const fixture = (name: string, input: Record<string, unknown>) => app.fixture.call(name, input, { scope })

  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' })
  if (seed) await seedAccountingTestFixture(fixture)
  await fixture('user.createUser', {
    id: 'admin',
    login: 'admin',
    password: 'correct horse',
    name: 'Administrator',
    defaultCompanyId: 'acme',
    superuser: true,
  })
  await fixture('user.grantCompany', { id: 'admin:acme', userId: 'admin', companyId: 'acme' })
  await fixture('product.saveCategory', { id: 'services', name: 'Dịch vụ' })
  await app.client.login({ login: 'admin', password: 'correct horse' })
  return app
}

test('account defaults HTTP keeps relations, locale, CSRF, rejected values and separate POST actions', async (t) => {
  const app = await bootDefaults(t)
  const path = '/admin/accounting/defaults'

  const page = await app.client.get(`${path}?lang=vi`)
  const html = await page.text()
  assert.equal(page.status, 200)
  assert.match(html, /data-ui="list-page"/)
  assert.match(html, /Nhóm đã cấu hình: 0/)
  assert.match(html, /id="account-defaults-form"/)
  assert.match(html, /id="account-category-form"/)
  assert.match(html, /name="action" value="category"/)
  assert.match(html, /action="\/admin\/accounting\/defaults\?lang=vi"/)
  assert.match(html, /Chưa nhóm nào có tài khoản riêng/)
  assert.equal((html.match(/data-island="backend\.relation-select"/g) ?? []).length, 6)
  assert.match(html, /&quot;listFunction&quot;:&quot;account\.listAccounts&quot;/)
  assert.doesNotMatch(
    withoutGlobalSearchDialog(html),
    /data-ui="record-workspace"|data-ui="modal-layer"|mail\.chatter/,
  )
  const initialDefaults = (await app.client.call<Row>('account.getDefaults', {})).value

  const unsupported = await app.client.request(`${path}?lang=vi`, { method: 'PUT' })
  assert.equal(unsupported.status, 405)

  const crossSite = await app.client.post(
    `${path}?lang=vi`,
    new URLSearchParams({ incomeAccountId: 'missing-account' }),
    {
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'https://cross-site.example',
      },
      redirect: 'manual',
    },
  )
  assert.equal(crossSite.status, 403)

  const rejected = await app.client.post(
    `${path}?lang=vi`,
    new URLSearchParams({
      taxPriceMode: 'excluded',
      incomeAccountId: 'missing-account',
      expenseAccountId: 'also-missing',
    }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  const rejectedHtml = await rejected.text()
  assert.equal(rejected.status, 200)
  assert.match(rejectedHtml, /data-ui="form-errors"(?: class="[^"]*")? role="alert"/)
  assert.match(rejectedHtml, /&quot;value&quot;:&quot;missing-account&quot;/)
  assert.match(rejectedHtml, /&quot;value&quot;:&quot;also-missing&quot;/)

  const accounts = (await app.client.call<Row[]>('account.listAccounts', {})).value
  const idOf = (code: string) => String(accounts.find((row) => row.code === code)?.id)
  // The form carries the version it was drawn from, and a refused one keeps it with what was typed.
  const versionIn = (page: string) => /name="expectedRevision"[^>]*value="(\d+)"/.exec(page)?.[1]
  const opened = versionIn(await (await app.client.get(`${path}?lang=en`)).text())
  assert.equal(opened, String(initialDefaults.revision))
  const send = (input: Record<string, string>) =>
    app.client.post(`${path}?lang=en`, new URLSearchParams({ taxPriceMode: 'excluded', ...input }), {
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      redirect: 'manual',
    })
  const unversioned = await send({ incomeAccountId: idOf('REV.OTHER') })
  assert.equal(unversioned.status, 200)
  assert.match(await unversioned.text(), /The version of the record being edited is missing/)
  const savedDefaults = await app.client.post(
    `${path}?lang=en`,
    new URLSearchParams({
      expectedRevision: opened!,
      taxPriceMode: 'excluded',
      incomeAccountId: idOf('REV.OTHER'),
      expenseAccountId: String(initialDefaults.expenseAccountId),
      receivableAccountId: idOf('AR'),
      payableAccountId: String(initialDefaults.payableAccountId),
    }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(savedDefaults.status, 303)
  assert.equal(savedDefaults.headers.get('location'), '/admin/accounting/defaults?lang=en')
  const defaults = (await app.client.call<Row>('account.getDefaults', {})).value
  assert.equal(defaults.incomeAccountId, idOf('REV.OTHER'))
  assert.equal(defaults.receivableAccountId, idOf('AR'))
  assert.equal(defaults.expenseAccountId, initialDefaults.expenseAccountId)
  assert.equal(defaults.payableAccountId, initialDefaults.payableAccountId)

  const late = await send({ expectedRevision: opened!, incomeAccountId: idOf('REV') })
  assert.equal(late.status, 200)
  const lateHtml = await late.text()
  assert.match(lateHtml, /Someone else changed this record/)
  assert.match(
    lateHtml,
    new RegExp(`&quot;value&quot;:&quot;${idOf('REV')}&quot;`),
    'the typed account stays',
  )
  assert.equal(versionIn(lateHtml), opened, 'sent again as it stands, it is refused again')
  assert.match(lateHtml, /Load new version/)
  assert.deepEqual((await app.client.call<Row>('account.getDefaults', {})).value, defaults)

  const rejectedCategory = await app.client.post(
    `${path}?lang=vi&editCategory=services`,
    new URLSearchParams({
      action: 'category',
      categoryId: 'services',
      incomeAccountId: 'missing-category-income',
      expenseAccountId: idOf('EXP'),
    }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  const rejectedCategoryHtml = await rejectedCategory.text()
  assert.equal(rejectedCategory.status, 200)
  assert.match(rejectedCategoryHtml, /Đặt tài khoản cho nhóm sản phẩm/)
  assert.match(rejectedCategoryHtml, /name="categoryId"[\s\S]*?value="services"[^>]*selected/)
  assert.match(rejectedCategoryHtml, /&quot;value&quot;:&quot;missing-category-income&quot;/)
  assert.match(rejectedCategoryHtml, new RegExp(`&quot;value&quot;:&quot;${idOf('EXP')}&quot;`))

  const savedCategory = await app.client.post(
    `${path}?lang=en&editCategory=services`,
    new URLSearchParams({
      action: 'category',
      categoryId: 'services',
      incomeAccountId: idOf('REV.OTHER'),
      expenseAccountId: idOf('EXP'),
    }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(savedCategory.status, 303)
  assert.equal(savedCategory.headers.get('location'), '/admin/accounting/defaults?lang=en')
  const categoryRows = (await app.client.call<Row[]>('account.listCategoryAccounts', {})).value
  assert.equal(categoryRows[0]?.categoryId, 'services')
  assert.equal(categoryRows[0]?.incomeAccountId, idOf('REV.OTHER'))
  assert.equal(categoryRows[0]?.expenseAccountId, idOf('EXP'))

  const edited = await (await app.client.get(`${path}?lang=en&editCategory=services`)).text()
  assert.match(edited, /Edit a product category/)
  assert.match(edited, /href="\/admin\/accounting\/defaults\?lang=en"/)
  assert.match(edited, /REV\.OTHER ·/)
  assert.match(edited, /EXP ·/)
})

const DEFAULTS = '/admin/accounting/defaults'
const FORM = { 'content-type': 'application/x-www-form-urlencoded' }
type App = Awaited<ReturnType<typeof bootDefaults>>

/** Rows no command can write any more: taxes from before the company-wide setting. */
const legacyTaxes = async (app: App, included: readonly boolean[]) => {
  const q = app.adapter!.quoteIdent.bind(app.adapter)
  for (const [index, id] of ['core-sale-tax', 'core-purchase-tax'].entries())
    await app.adapter!.run(
      `UPDATE ${q(tableNameFor('account.Tax'))} SET ${q('priceInclude')} = ${included[index] ? 'TRUE' : 'FALSE'} WHERE ${q('id')} = '${id}'`,
    )
}
const defaultsPage = async (client: App['client'], lang = 'vi') =>
  await (await client.get(`${DEFAULTS}?lang=${lang}`)).text()
const selected = (html: string) => {
  const select = /<select[^>]*name="taxPriceMode"[\s\S]*?<\/select>/.exec(html)?.[0]
  assert.ok(select, 'the price entry select is drawn')
  return /<option[^>]*value="([^"]*)"[^>]*\sselected/.exec(select)?.[1] ?? ''
}
const held = async (app: App) => (await app.client.call<Row>('account.getDefaults', {})).value

for (const { name, included, inferred, sentence } of [
  {
    name: 'tax excluded',
    included: [false, false],
    inferred: 'excluded',
    sentence: /tạm tính theo “Giá chưa gồm thuế”/,
  },
  {
    name: 'tax included',
    included: [true, true],
    inferred: 'included',
    sentence: /tạm tính theo “Giá đã gồm thuế”/,
  },
  {
    name: 'disagreeing',
    included: [true, false],
    inferred: null,
    sentence: /chưa tạo được chứng từ mới cho tới khi chọn/,
  },
])
  test(`account defaults stay unchosen over ${name} legacy taxes until someone chooses`, async (t) => {
    const app = await bootDefaults(t)
    await legacyTaxes(app, included)

    const html = await defaultsPage(app.client)
    assert.equal(selected(html), '')
    assert.match(html, /Chọn cách nhập giá của công ty/)
    assert.match(html, /Công ty chưa chọn cách nhập giá/)
    assert.match(html, sentence)
    assert.match(await defaultsPage(app.client, 'en'), /The company has not chosen a price entry mode/)

    // What is in force for the callers that compute is untouched; only the choice is absent.
    const before = await held(app)
    assert.equal(before.taxPriceMode, inferred)
    assert.equal(before.chosenTaxPriceMode, null)

    // Blank, or left out of the request altogether: nothing is written, the field says why.
    for (const blank of [{ taxPriceMode: '' }, {}] as Record<string, string>[]) {
      const refused = await app.client.post(
        `${DEFAULTS}?lang=vi`,
        new URLSearchParams({
          expectedRevision: String(before.revision),
          incomeAccountId: 'core-revenue',
          expenseAccountId: 'core-expense',
          receivableAccountId: 'core-receivable',
          payableAccountId: 'core-payable',
          ...blank,
        }),
        { headers: FORM, redirect: 'manual' },
      )
      assert.equal(refused.status, 200)
      const refusedHtml = await refused.text()
      // The message sits under the field itself, which is marked invalid.
      assert.match(
        refusedHtml,
        /<small data-ui="form-error"(?: class="[^"]*")? id="[^"]*-taxPriceMode-error">(?:<!--[^>]*-->)*Chọn cách nhập giá của công ty trước khi lưu\./,
      )
      assert.equal(selected(refusedHtml), '')
      assert.deepEqual(await held(app), before)
    }

    // A server caller changing only an account still stores no mode.
    const accountOnly = await app.client.call<Row>('account.saveDefaults', {
      expectedRevision: before.revision,
      incomeAccountId: 'core-revenue',
    })
    assert.equal(accountOnly.value.ok, true)
    assert.equal((await held(app)).chosenTaxPriceMode, null)
  })

test('account defaults with no stored row draw a blank price entry mode', async (t) => {
  const app = await bootDefaults(t, { seed: false })
  const before = await held(app)
  assert.equal(before.id, undefined)
  assert.equal(before.taxPriceMode, 'excluded')
  assert.equal(before.chosenTaxPriceMode, null)
  const html = await defaultsPage(app.client)
  assert.equal(selected(html), '')
  assert.match(html, /Công ty chưa chọn cách nhập giá/)
})

for (const mode of ['excluded', 'included'])
  test(`account defaults show the chosen ${mode} price entry mode`, async (t) => {
    const app = await bootDefaults(t)
    const saved = await app.client.post(
      `${DEFAULTS}?lang=vi`,
      new URLSearchParams({ expectedRevision: String((await held(app)).revision), taxPriceMode: mode }),
      { headers: FORM, redirect: 'manual' },
    )
    assert.equal(saved.status, 303)
    const after = await held(app)
    assert.deepEqual([after.taxPriceMode, after.chosenTaxPriceMode], [mode, mode])
    const html = await defaultsPage(app.client)
    assert.equal(selected(html), mode)
    assert.doesNotMatch(html, /Công ty chưa chọn cách nhập giá/)
  })

test('account defaults tell a reader that no price entry mode is chosen', async (t) => {
  const app = await bootDefaults(t)
  const scope = { company: 'acme', branches: null }
  const fixture = (name: string, input: Record<string, unknown>) => app.fixture.call(name, input, { scope })
  await fixture('user.saveRole', { id: 'reader', name: 'Reader' })
  await fixture('user.createUser', {
    id: 'reader',
    login: 'reader',
    password: 'correct horse',
    name: 'Reader',
    defaultCompanyId: 'acme',
  })
  await fixture('user.grantCompany', { id: 'reader:acme', userId: 'reader', companyId: 'acme' })
  await fixture('user.assignRole', { id: 'reader-role', userId: 'reader', roleId: 'reader' })
  for (const fnKey of [
    'account.getDefaults',
    'account.listAccounts',
    'account.listCategoryAccounts',
    'product.listCategories',
  ])
    await fixture('user.grantFunction', { id: fnKey, roleId: 'reader', fnKey })
  const reader = app.client.anonymous()
  await reader.login({ login: 'reader', password: 'correct horse' })

  const html = await defaultsPage(reader)
  assert.doesNotMatch(html, /name="taxPriceMode"/)
  assert.match(html, /<dd[^>]*>(?:\s|<[^/][^>]*>)*Chưa chọn</)
  assert.doesNotMatch(html, /<dd[^>]*>(?:\s|<[^/][^>]*>)*Giá (chưa|đã) gồm thuế</)
  assert.match(await defaultsPage(reader, 'en'), /Not chosen/)
})
