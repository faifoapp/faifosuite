import { saleOrderPreview } from '../packages/faifosuite/src/modules/sale_backend/screens/order/cache.ts'
import {
  saleDocumentOf,
  saleRecordBack,
} from '../packages/faifosuite/src/modules/sale_backend/record/routes.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Row, ServeContext, Route } from '@faifoapp/ketjs'
import { setup } from './fixtures/sale/commerce.ts'
import { orderWorkflowFunction } from '../packages/faifosuite/src/modules/sale_backend/record/workflow.ts'

test('Commerce direct quotation and order pages mount the native record with scoped data and print targets', async (t) => {
  const { app, add } = await setup(t)
  await add()
  for (const path of ['/admin/sales/quotations/order', '/admin/sales/orders/order']) {
    const response = await app.client.get(`${path}?lang=en&company=acme&branch=`)
    assert.equal(response.status, 200)
    const html = await response.text()
    assert.match(html, /sale.order-page/)
    assert.doesNotMatch(html, /\[object Object\]/, 'extension markup must remain renderable')
    assert.doesNotMatch(
      html,
      /name="productUomQty"/,
      'the page reads record and grid data through native context',
    )
    assert.match(html, /company=acme/)
  }
  assert.equal((await app.client.get('/admin/sales/orders/missing')).status, 404)
  const response = await app.client.get('/admin/sales/record/order/context?lang=en')
  assert.equal(response.status, 200)
  const { data } = (await response.json()) as { data: Row }
  assert.equal((data.permissions as Row).applyLineGrid, true)
  assert.equal((data.record as Row).warehouseName, 'Warehouse')
  assert.equal(((data.record as Row).lines as Row[])[0]!.productUomName, 'Box of 12')
  // Commerce composes `report` (#2322), so a quotation offers its print on the live render route.
  assert.deepEqual(data.reports, [{ label: 'Quotation', href: '/reports/sale.quotation/order?lang=en' }])
})

test('Commerce native workflow refuses stale confirmations and cross-origin commands, then refreshes state and reports', async (t) => {
  const { app, add, call } = await setup(t)
  const before = await call('sale.getOrder', { id: 'order' })
  await add()
  const post = (body: Row, origin?: string) =>
    app.client.post('/admin/sales/order-command?lang=en', JSON.stringify(body), {
      headers: { 'content-type': 'application/json', ...(origin ? { origin } : {}) },
    })
  const stale = await post({ command: 'confirmOrder', id: 'order', expectedRevision: before.revision })
  const refused = ((await stale.json()) as { value: Row }).value
  assert.equal(refused.ok, false)
  assert.equal((refused.errors as Row[])[0]!.code, 'sale.error.orderChanged')
  assert.equal((await post({ command: 'confirmOrder', id: 'order' }, 'https://foreign.example')).status, 403)
  assert.equal((await post({ command: 'deleteEverything', id: 'order' })).status, 400)
  const current = await call('sale.getOrder', { id: 'order' })
  const confirmed = await post({ command: 'confirmOrder', id: 'order', expectedRevision: current.revision })
  assert.equal(((await confirmed.json()) as { value: Row }).value.ok, true)
  const { data } = (await (await app.client.get('/admin/sales/record/order/context?lang=en')).json()) as {
    data: Row
  }
  assert.equal((data.record as Row).state, 'sale')
  // Once confirmed, the order prints as a sales order and a proforma estimate instead of a quotation.
  assert.deepEqual(data.reports, [
    { label: 'Sales order', href: '/reports/sale.salesOrder/order?lang=en' },
    { label: 'Proforma estimate', href: '/reports/sale.proforma/order?lang=en' },
  ])
  assert.equal((await app.client.get('/admin/sales/order-command')).status, 405)
})

test('Commerce read-only users see direct records without cost or workflow authority', async (t) => {
  const { app, save, add, fixture } = await setup(t)
  await add()
  await save('sale.confirmOrder', { id: 'order' })
  await save('user.saveRole', { id: 'reader', name: 'Sales reader' })
  for (const fnKey of ['sale.getOrder', 'sale.listOrders'])
    await save('user.grantFunction', { id: `reader-${fnKey}`, roleId: 'reader', fnKey })
  await fixture('user.createUser', {
    id: 'reader',
    login: 'reader',
    name: 'Reader',
    password: 'test-password',
    defaultCompanyId: 'acme',
  })
  await save('user.grantCompany', { id: 'reader-acme', userId: 'reader', companyId: 'acme' })
  await save('user.assignRole', { id: 'reader-role', userId: 'reader', roleId: 'reader' })
  await app.client.login({ login: 'reader', password: 'test-password' })
  assert.equal((await app.client.get('/admin/sales/quotations/order')).status, 200)
  const { data } = (await (await app.client.get('/admin/sales/record/order/context?lang=en')).json()) as {
    data: Row
  }
  assert.equal((data.permissions as Row).applyLineGrid, false)
  assert.equal((data.permissions as Row).getLineCosts, false)
  assert.equal(data.lineCosts, undefined)
  assert.ok(((data.record as Row).moves as Row[]).length > 0)
  assert.ok(((data.record as Row).moves as Row[]).every((move) => move.pickingHref === null))
  assert.equal((await app.client.get('/admin/sales/record/missing/cache-session?company=acme')).status, 404)
  const forged = await app.client.post(
    '/admin/sales/order-command',
    JSON.stringify({ command: 'confirmOrder', id: 'order' }),
    { headers: { 'content-type': 'application/json' } },
  )
  assert.equal(forged.status, 403)
})

test('Workflow selection preserves installed loyalty functions and base fallbacks', async () => {
  const req = {} as Parameters<Route>[1]
  const ctx = {
    live: async () => ({ functions: { 'loyalty_sale.confirmOrder': {} } }),
  } as unknown as ServeContext
  assert.equal(await orderWorkflowFunction(ctx, req, 'confirmOrder'), 'loyalty_sale.confirmOrder')
  assert.equal(await orderWorkflowFunction(ctx, req, 'cancelOrder'), 'sale.cancelOrder')
})

test('Sales record back targets retain list scope and refuse external or unrelated destinations', () => {
  const url = new URL('https://example.test/admin/sales/orders/order?lang=en&company=acme')
  url.searchParams.set('returnTo', '/admin/sales/orders?productId=sku&lang=vi#row=order')
  assert.equal(
    saleRecordBack(url, '/admin/sales/orders'),
    '/admin/sales/orders?productId=sku&lang=vi&company=acme#row=order',
  )
  for (const target of [
    'https://foreign.example/admin/sales/orders',
    '/admin/users',
    'javascript:alert(1)',
  ]) {
    url.searchParams.set('returnTo', target)
    assert.equal(saleRecordBack(url, '/admin/sales/orders'), '/admin/sales/orders?lang=en&company=acme')
  }
})

test('Sales IndexedDB projection stores only the fields used by the read-only record heading', () => {
  assert.deepEqual(
    saleOrderPreview({
      id: 'order',
      name: 'SO-01',
      state: 'sale',
      locked: true,
      revision: 5,
      margin: '100',
      permissions: { confirmOrder: true },
      draftId: 'private-draft',
      lines: [{ cost: '50' }],
      pickings: [],
      invoices: [],
      deposits: [{ amount: '500' }],
    }),
    { id: 'order', name: 'SO-01', state: 'sale', locked: true },
  )
})

test('Commerce Sales command route rejects invalid closed forms at their fields', async (t) => {
  const { app } = await setup(t)
  const post = async (form: string, input: Row) => {
    const response = await app.client.post(
      `/admin/sales/order-command?lang=en&form=${form}`,
      JSON.stringify(input),
      {
        headers: { 'content-type': 'application/json' },
      },
    )
    assert.equal(response.status, 422)
    const payload = (await response.json()) as { errors: { field: string }[] }
    return payload.errors.map(({ field }) => field)
  }
  assert.deepEqual(await post('create', { id: 'new-order' }), ['partnerId', 'warehouseId'])
  assert.deepEqual(
    await post('deposit-percent', { id: 'deposit', orderId: 'order', method: 'cash', percent: '101' }),
    ['percent'],
  )
})

test('Commerce closed quotation command replays a matching request and rejects a changed payload', async (t) => {
  const { app } = await setup(t)
  const headers = { 'content-type': 'application/json', 'idempotency-key': 'create-quotation-replay' }
  const input = { id: 'new-quotation', partnerId: 'buyer', warehouseId: 'wh' }
  const post = (path: string, body: Row) => app.client.post(path, JSON.stringify(body), { headers })
  const first = await post('/admin/sales/order-command?form=create', input)
  assert.equal(first.status, 200)
  const created = (await first.json()) as { value: Row }
  assert.equal(created.value.ok, true)
  const replay = await post('/admin/sales/order-command?form=create', input)
  assert.equal(replay.status, 200)
  assert.deepEqual(await replay.json(), created)
  const conflict = await post('/admin/sales/order-command?form=create', { ...input, id: 'other-quotation' })
  assert.equal(conflict.status, 400)
  assert.equal(((await conflict.json()) as Row).code, 'E_IDEMPOTENCY_CONFLICT')
})

test('Commerce Sales workspace leaves the variant matrix address to the shell', () => {
  const address = new URL('https://commerce.example/admin/sales/quotations/order?lang=en')
  assert.deepEqual(saleDocumentOf(address), { collection: '/admin/sales/quotations', id: 'order' })
  address.searchParams.set('record', 'sale.variantMatrix:goods')
  address.searchParams.set('matrixOrderId', 'order')
  assert.equal(saleDocumentOf(address), undefined)
})

test('Commerce Sales bulk print reuses the existing scoped quotation reports', async (t) => {
  const { app } = await setup(t)
  const list = await app.client.get('/admin/sales/quotations?lang=en&company=acme')
  assert.match(await list.text(), /Print selected documents/)
  const post = (selected: string, report = 'sale.quotation') =>
    app.client.post(
      '/admin/sales/print-selection?lang=en&company=acme',
      new URLSearchParams({
        action: 'print',
        report,
        returnTo: '/admin/sales/quotations?lang=en&q=jacket',
        ['selected.' + selected]: 'on',
      }).toString(),
      { headers: { 'content-type': 'application/x-www-form-urlencoded' } },
    )
  const response = await post('order')
  assert.equal(response.status, 200)
  const html = await response.text()
  assert.match(html, /\/reports\/sale\.quotation\/order\?lang=en&amp;company=acme/)
  assert.match(html, /\/admin\/sales\/quotations\?lang=en&amp;q=jacket&amp;company=acme/)
  assert.equal((await post('missing')).status, 404)
  assert.equal((await post('order', 'sale.salesOrder')).status, 404)
})
