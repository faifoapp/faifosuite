import { withoutGlobalSearchDialog } from './helpers/shell.ts'
import { readList } from './helpers/document-list.ts'
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { seedAccountingTestFixture } from './accounting-test-fixture.ts'

const formHeaders = { 'content-type': 'application/x-www-form-urlencoded' }
const post = { headers: formHeaders, redirect: 'manual' as const }

const bootPayments = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'acme', branches: null }
  const fixture = (name: string, input: Record<string, unknown>) => app.fixture.call(name, input, { scope })
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' })
  await seedAccountingTestFixture(fixture)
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
  await app.client.get('/admin/accounting/payments?lang=vi')
  await app.client.call('partner.savePartner', {
    id: 'customer-payment',
    kind: 'company',
    name: 'Khách hàng thanh toán',
  })
  const accounts = (await app.client.call<Row[]>('account.listAccounts', {})).value
  const journals = (await app.client.call<Row[]>('account.listJournals', {})).value
  return {
    app,
    bankId: String(journals.find((row) => row.type === 'bank')?.id),
    receivableId: String(accounts.find((row) => row.code === 'AR')?.id),
  }
}

test('payments HTTP separates a filtered ListPage from its stable full FormPage', async (t) => {
  const { app, bankId, receivableId } = await bootPayments(t)
  const path = '/admin/accounting/payments'
  await app.client.call('account.registerPayment', {
    id: 'payment-http-list',
    name: 'PAY/HTTP/LIST',
    paymentType: 'inbound',
    partnerType: 'customer',
    partnerId: 'customer-payment',
    journalId: bankId,
    destinationAccountId: receivableId,
    amount: '125000',
    memo: 'NEEDLE PAYMENT',
  })

  const returnTo = `${path}?lang=vi&preset=paid&preset=inbound&preset=customer&q=NEEDLE+PAYMENT`
  const list = await app.client.get(returnTo)
  const listHtml = await list.text()
  assert.equal(list.status, 200)
  assert.match(listHtml, /data-ui="list-page"/)
  const [row, ...others] = (await readList(app.client, returnTo)).rows
  assert.equal(others.length, 0)
  assert.equal(row?.name, 'PAY/HTTP/LIST')
  assert.match(String(row?.partner), /^Khách hàng thanh toán · /)
  assert.equal(row?.moveId, 'payment-http-list:move')
  // The search-filter bar carries what the three facet menus used to carry.
  assert.match(listHtml, /data-island="backend\.row-list-controls"/)
  assert.doesNotMatch(listHtml, /name="q"[^>]*data-ui="chrome-search-input"/)
  assert.match(listHtml, /href="\/admin\/accounting\/payments\/new\?lang=vi&amp;returnTo=/)
  assert.doesNotMatch(
    withoutGlobalSearchDialog(listHtml),
    /payment-register-form|data-ui="modal-layer"|mail\.chatter/,
  )

  const create = await app.client.get(`${path}/new?lang=vi&returnTo=${encodeURIComponent(returnTo)}`)
  const createHtml = await create.text()
  assert.equal(create.status, 200)
  assert.match(createHtml, /data-ui="form-page"(?: class="[^"]*")? data-scope="account-payment-form-page"/)
  assert.match(createHtml, /id="payment-register-form"/)
  for (const name of [
    'name',
    'paymentType',
    'partnerType',
    'partnerId',
    'journalId',
    'destinationAccountId',
    'amount',
    'date',
    'memo',
    'paymentReference',
    'reconcileLineId',
  ])
    assert.match(createHtml, new RegExp(`name="${name}"`), name)
  assert.equal((createHtml.match(/data-island="backend\.relation-select"/g) ?? []).length, 2)
  assert.match(createHtml, /type="hidden" name="action" value="register"/)
  assert.match(createHtml, /type="hidden" name="id" value="[^"]+"/)
  assert.match(createHtml, /href="\/admin\/accounting\/payments\?lang=vi&amp;preset=paid/)
  assert.doesNotMatch(
    withoutGlobalSearchDialog(createHtml),
    /data-ui="list-page"|data-ui="modal-layer"|mail\.chatter/,
  )

  const unsafe = await (await app.client.get(`${path}/new?lang=en&returnTo=https://evil.example/`)).text()
  assert.match(unsafe, /href="\/admin\/accounting\/payments\?lang=en"/)
  assert.doesNotMatch(unsafe, /evil\.example/)
  assert.equal((await app.client.request(`${path}/new`, { method: 'PUT' })).status, 405)
  for (const target of [path, `${path}/new`]) {
    const forged = await app.client.post(
      target,
      new URLSearchParams({ action: 'register', id: 'forged-payment' }),
      {
        headers: { ...formHeaders, origin: 'https://cross-site.example' },
        redirect: 'manual',
      },
    )
    assert.equal(forged.status, 403)
  }
})

test('the payments list filters and names the states a payment is written with', async (t) => {
  const { app, bankId, receivableId } = await bootPayments(t)
  const path = '/admin/accounting/payments'
  const register = (id: string, name: string) =>
    app.client.call('account.registerPayment', {
      id,
      name,
      paymentType: 'inbound',
      partnerType: 'customer',
      partnerId: 'customer-payment',
      journalId: bankId,
      destinationAccountId: receivableId,
      amount: '1000',
    })
  await register('payment-kept', 'PAY/KEPT')
  await register('payment-undone', 'PAY/UNDONE')
  const undone = await app.client.call<Row>('account.reverseMove', {
    id: 'payment-undone:move',
    reversalId: 'payment-undone:reversal',
  })
  assert.equal(undone.value.ok, true, JSON.stringify(undone.value))
  const reversed = await readList(app.client, `${path}?lang=vi&preset=reversed`)
  assert.deepEqual(
    reversed.rows.map((row) => [row.name, row.state]),
    [['PAY/UNDONE', 'reversed']],
  )
  // An invoice's own payment states are not a payment's.
  assert.deepEqual(
    Object.keys(reversed.counts).filter((key) => ['not_paid', 'partial'].includes(key)),
    [],
  )
  const grouped = await readList(app.client, `${path}?lang=vi&group=state`)
  assert.deepEqual(grouped.groups?.map((group) => group.label).sort(), ['Đã thanh toán', 'Đã đảo'].sort())
  const page = await (await app.client.get(`${path}?lang=vi`)).text()
  assert.match(page, /Đã đảo/)
})

test('payment POST retains every rejected value and retries one stable record', async (t) => {
  const { app, bankId, receivableId } = await bootPayments(t)
  const path = '/admin/accounting/payments'
  const returnTo = `${path}?lang=vi&preset=paid`
  const formPath = `${path}/new?lang=vi&returnTo=${encodeURIComponent(returnTo)}`
  const rejected = await app.client.post(
    formPath,
    new URLSearchParams({
      action: 'register',
      id: 'payment-retry-token',
      name: 'PAY/RETRY',
      paymentType: 'inbound',
      partnerType: 'customer',
      partnerId: 'customer-payment',
      journalId: bankId,
      destinationAccountId: 'missing-control-account',
      amount: '225000',
      date: '2026-08-27',
      memo: 'Giá trị nhập dở',
      paymentReference: 'REF-RETRY',
      reconcileLineId: 'missing-open-item',
    }),
    post,
  )
  const rejectedHtml = await rejected.text()
  assert.equal(rejected.status, 200)
  assert.match(rejectedHtml, /data-ui="form-page"/)
  assert.match(rejectedHtml, /type="hidden" name="id" value="payment-retry-token"/)
  assert.match(rejectedHtml, /name="name"[^>]*value="PAY\/RETRY"/)
  assert.match(rejectedHtml, /name="amount"[^>]*data-number-locale="inherit"[^>]*value="225000"/)
  assert.match(rejectedHtml, /name="date"[^>]*value="2026-08-27"/)
  assert.match(rejectedHtml, /name="memo"[^>]*value="Giá trị nhập dở"/)
  assert.match(rejectedHtml, /name="paymentReference"[^>]*value="REF-RETRY"/)
  assert.match(rejectedHtml, /&quot;value&quot;:&quot;customer-payment&quot;/)
  assert.match(rejectedHtml, /&quot;value&quot;:&quot;missing-control-account&quot;/)
  assert.match(rejectedHtml, /<option value="missing-open-item" selected="true">/)
  assert.match(rejectedHtml, /href="\/admin\/accounting\/payments\?lang=vi&amp;preset=paid"/)

  const body = new URLSearchParams({
    action: 'register',
    id: 'payment-retry-token',
    name: 'PAY/RETRY',
    paymentType: 'inbound',
    partnerType: 'customer',
    partnerId: 'customer-payment',
    journalId: bankId,
    destinationAccountId: receivableId,
    amount: '225000',
    memo: 'Thanh toán retry hoàn chỉnh',
    paymentReference: 'REF-RETRY',
  })
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const saved = await app.client.post(formPath, new URLSearchParams(body), post)
    assert.equal(saved.status, 303)
    assert.equal(saved.headers.get('location'), returnTo)
  }
  const payments = (await app.client.call<Row[]>('account.listPayments', {})).value
  assert.equal(payments.filter((row) => row.id === 'payment-retry-token').length, 1)

  const invalidAction = await app.client.post(
    `${path}/new?lang=vi`,
    new URLSearchParams({ action: 'archive', id: 'payment-wrong-action' }),
    post,
  )
  assert.equal(invalidAction.status, 400)
  assert.ok(
    !(await app.client.call<Row[]>('account.listPayments', {})).value.some(
      (row) => row.id === 'payment-wrong-action',
    ),
  )

  const legacy = await app.client.post(
    `${path}?lang=en`,
    new URLSearchParams({
      id: 'payment-legacy-post',
      name: 'PAY/LEGACY',
      paymentType: 'inbound',
      partnerType: 'customer',
      partnerId: 'customer-payment',
      journalId: bankId,
      destinationAccountId: receivableId,
      amount: '1000',
    }),
    post,
  )
  assert.equal(legacy.status, 303)
  assert.equal(legacy.headers.get('location'), `${path}?lang=en`)
})

test('a payment form session hears its outcome as data, and one record comes of a repeated send', async (t) => {
  const { app, bankId, receivableId } = await bootPayments(t)
  const path = '/admin/accounting/payments'
  const send = (values: Record<string, string>) =>
    app.client.post(
      `${path}/new?lang=vi`,
      new URLSearchParams({
        id: 'payment-session',
        name: 'PAY/SESSION',
        paymentType: 'inbound',
        partnerType: 'customer',
        partnerId: 'customer-payment',
        journalId: bankId,
        destinationAccountId: receivableId,
        ...values,
      }),
      { ...post, headers: { ...formHeaders, 'x-account-document-form': '1' } },
    )
  const refused = await send({ amount: '0' })
  assert.equal(refused.status, 200)
  const { issues } = (await refused.json()) as { issues: Array<{ field: string | null; message: string }> }
  assert.ok(issues.length > 0)
  for (const { message } of issues) assert.match(message, /\S/)
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const saved = await send({ amount: '225000' })
    assert.equal(saved.status, 200)
    assert.deepEqual(await saved.json(), { location: `${path}?lang=vi` })
  }
  const payments = (await app.client.call<Row[]>('account.listPayments', {})).value
  assert.equal(payments.filter((row) => row.id === 'payment-session').length, 1)
})
