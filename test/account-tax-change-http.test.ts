import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { seedAccountingTestFixture } from './accounting-test-fixture.ts'

const path = '/admin/accounting/tax-changes'

const boot = async (t: TestContext) => {
  t.mock.timers.enable({ apis: ['Date'], now: Date.parse('2026-12-15T03:00:00.000Z') })
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'acme', branches: null }
  const fixture = async (name: string, input: Record<string, unknown>) => {
    const { value } = await app.fixture.call<Row>(name, input, { scope })
    assert.notEqual(value?.ok, false, `${name}: ${JSON.stringify(value)}`)
    return value
  }
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' })
  await seedAccountingTestFixture(fixture)
  for (const [id, name, amount, validTo] of [
    ['reduced', 'GTGT 8%', '8', '2026-12-31'],
    ['chosen', 'GTGT chọn', '9', null],
  ])
    await fixture('account.saveTax', {
      id,
      name,
      amount,
      typeTaxUse: 'sale',
      amountType: 'percent',
      accountId: 'core-output-tax',
      ...(validTo ? { validTo } : {}),
    })
  await fixture('uom.saveUnit', { id: 'unit', name: 'Unit', relativeFactor: '1' })
  for (const [id, taxId] of [
    ['apple', 'reduced'],
    ['pear', 'reduced'],
    ['bare', null],
  ]) {
    await fixture('product.saveTemplate', {
      id,
      name: `Hàng ${id}`,
      type: 'goods',
      uomId: 'unit',
      saleOk: true,
    })
    if (taxId) await fixture('account.setProductTax', { templateId: id, taxId })
  }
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
  const page = async (query = '') => {
    const response = await app.client.get(`${path}?lang=vi${query}`)
    assert.equal(response.status, 200)
    return response.text()
  }
  const post = (values: Record<string, string>) =>
    app.client.request(`${path}?lang=vi`, {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      redirect: 'manual',
      body: new URLSearchParams(values),
    })
  const reduced = async () =>
    (await app.client.call<Row[]>('account.listTaxes', { includeArchived: true })).value.find(
      (tax) => tax.id === 'reduced',
    )!
  return { app, fixture, page, post, reduced }
}

const change = { fromTaxId: 'reduced', toTaxId: 'chosen', effectiveFrom: '2027-01-01' }

test('a rate is changed for the products previewed, and the change can be cancelled before its day', async (t) => {
  const f = await boot(t)
  const before = await f.page()
  assert.match(before, /GTGT 8% hết hiệu lực ngày/)
  assert.match(before, /2 sản phẩm đang mang thuế này/)
  assert.match(before, /1 sản phẩm đang bán chưa gắn thuế bán/)
  assert.doesNotMatch(before, /tax-change-apply/)

  const preview = await f.page(`&${new URLSearchParams(change)}`)
  assert.match(preview, /2 sản phẩm sẽ đổi thuế/)
  assert.match(preview, /Hàng apple/)
  assert.equal((await f.reduced()).successorId ?? null, null, 'a preview writes nothing')

  // A product added since the preview has not been confirmed by anybody.
  const revision = String((await f.reduced()).revision ?? 0)
  await f.fixture('account.setProductTax', { templateId: 'bare', taxId: 'reduced' })
  const confirm = { action: 'apply', ...change, expectedRevision: revision }
  const moved = await f.post({ ...confirm, expectedProducts: '2' })
  assert.notEqual(moved.status, 303)
  assert.match(await moved.text(), /3 sản phẩm sẽ đổi thuế/)
  assert.equal((await f.reduced()).successorId ?? null, null)

  assert.equal((await f.post({ ...confirm, expectedProducts: '3' })).status, 303)
  const held = await f.reduced()
  assert.equal(held.successorId, 'chosen')
  const after = await f.page()
  assert.doesNotMatch(after, /GTGT 8% hết hiệu lực ngày/)
  assert.match(after, /cancel-tax-change-reduced/)
  assert.match(await (await f.app.client.get('/admin/accounting/taxes?lang=vi')).text(), /GTGT chọn/)

  const cancel = { action: 'cancel', taxId: 'reduced', expectedRevision: String(held.revision) }
  assert.equal((await f.post(cancel)).status, 303)
  assert.equal((await f.reduced()).successorId ?? null, null)
})

test('a change that has started is not cancelled, and refusals are said on the form', async (t) => {
  const f = await boot(t)
  const expectedRevision = String((await f.reduced()).revision ?? 0)
  await f.post({ action: 'apply', ...change, expectedProducts: '2', expectedRevision })
  assert.equal((await f.reduced()).successorId, 'chosen')
  assert.match(await f.page('&fromTaxId=chosen&toTaxId=chosen&effectiveFrom=2027-01-01'), /role="alert"/)

  t.mock.timers.setTime(Date.parse('2026-12-31T17:30:00.000Z'))
  // The session outlived by the clock is opened again.
  await f.app.client.login({ login: 'admin', password: 'correct horse' })
  assert.doesNotMatch(await f.page(), /cancel-tax-change-reduced/)
  const revision = String((await f.reduced()).revision)
  const refused = await f.post({ action: 'cancel', taxId: 'reduced', expectedRevision: revision })
  assert.notEqual(refused.status, 303)
  assert.equal((await f.reduced()).successorId, 'chosen')
})
