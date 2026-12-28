import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { renderReportHtml } from '@faifoapp/ketjs/pdf'
import { compileReport } from '../packages/faifosuite/src/modules/report/routes.ts'
import { reports } from '../packages/faifosuite/src/modules/stock/reports.ts'
import { boot } from './fixtures/sale/commerce.ts'

const CARD = 'Mừng khai trương\nChúc hồng phát'
const RIBBON = 'Công ty Mẫu kính tặng'

/** A gift basket made to order, sold on orders the test names. */
async function basketShop(t: TestContext) {
  const r = await boot(t)
  await r.save('stock.saveWarehouse', { id: 'hcm', name: 'HCM', code: 'HCM' })
  await r.save('stock.saveLocation', { id: 'production', name: 'Sản xuất', usage: 'production' })
  await r.save('partner.savePartner', { id: 'buyer', kind: 'company', name: 'Buyer' })
  await r.save('partner.grantRole', { id: 'buyer-role', partnerId: 'buyer', role: 'customer' })
  for (const [id, name] of [
    ['apple', 'Táo'],
    ['basket', 'Giỏ quà'],
  ] as const) {
    await r.save('product.saveRecord', {
      id,
      name,
      type: 'goods',
      defaultCode: id.toUpperCase(),
      uomId: 'each',
      listPrice: '100',
      saleOk: true,
    })
    await r.save('stock.configureProduct', { templateId: id, isStorable: true, tracking: 'none' })
  }
  await r.save('manufacturing.saveBom', {
    id: 'bom',
    code: 'BOM',
    productId: 'basket:default',
    productQty: '1',
    productUomId: 'each',
    toOrder: true,
    lines: [{ id: 'bom-apple', productId: 'apple:default', productQty: '1', productUomId: 'each' }],
  })
  const sell = async (id: string, delivery: Row = {}) => {
    await r.save('sale.createOrder', {
      id,
      partnerId: 'buyer',
      warehouseId: 'hcm',
      dateOrder: '2027-01-10T02:00:00.000Z',
      ...delivery,
    })
    await r.save('sale.addLine', {
      id: `${id}-basket`,
      orderId: id,
      productId: 'basket:default',
      productUomId: 'each',
      productUomQty: '1',
    })
    await r.save('sale.confirmOrder', { id })
  }
  const order = (id: string) => r.call('sale.getOrder', { id })
  const promise = async (id: string, change: Row) =>
    (
      await r.app.client.call<Row>('sale.saveDeliveryPromise', {
        id,
        expectedRevision: (await order(id)).revision,
        ...change,
      })
    ).value
  return { ...r, sell, order, promise }
}

test('order delivery time HTTP: hours are kept in the company clock, and an invalid promise writes nothing', async (t) => {
  const r = await basketShop(t)
  await r.sell('so', { commitmentDate: '2027-01-15', commitmentWindow: '09:00-11:00' })
  const held = async () => {
    const row = await r.order('so')
    return [
      new Date(String(row.commitmentDate)).toISOString(),
      row.commitmentWindow ?? null,
      row.cardMessage ?? null,
      row.ribbonText ?? null,
    ]
  }
  assert.deepEqual(await held(), ['2027-01-15T02:00:00.000Z', '09:00-11:00', null, null])

  for (const [change, code] of [
    [{ commitmentWindow: '11:00-09:00' }, 'sale.error.delivery.windowInvalid'],
    [{ commitmentWindow: '25:00' }, 'sale.error.delivery.windowInvalid'],
    [{ commitmentDate: null, commitmentWindow: '09:00' }, 'sale.error.delivery.windowNeedsDate'],
    [{ cardMessage: 'x'.repeat(1001) }, 'sale.error.delivery.cardTooLong'],
    [{ ribbonText: 'x'.repeat(201) }, 'sale.error.delivery.ribbonTooLong'],
  ] as const) {
    const refused = await r.promise('so', change)
    assert.equal(refused.ok, false, code)
    assert.match(JSON.stringify(refused), new RegExp(code.replaceAll('.', '\\.')))
  }
  assert.deepEqual(await held(), ['2027-01-15T02:00:00.000Z', '09:00-11:00', null, null])

  // Another day keeps the hours; words come alone without touching either.
  assert.equal((await r.promise('so', { commitmentDate: '2027-01-16' })).ok, true)
  assert.equal((await r.promise('so', { cardMessage: CARD, ribbonText: RIBBON })).ok, true)
  assert.deepEqual(await held(), ['2027-01-16T02:00:00.000Z', '09:00-11:00', CARD, RIBBON])
  // One hour instead of a span, then the day alone.
  assert.equal((await r.promise('so', { commitmentWindow: '14:30' })).ok, true)
  assert.deepEqual((await held()).slice(0, 2), ['2027-01-16T07:30:00.000Z', '14:30'])
  assert.equal((await r.promise('so', { commitmentWindow: null })).ok, true)
  assert.deepEqual((await held()).slice(0, 2), ['2027-01-15T17:00:00.000Z', null])
})

test('order delivery time HTTP: the production order and the delivery slip say what the order says, also after it changes', async (t) => {
  const r = await basketShop(t)
  await r.sell('so', {
    commitmentDate: '2027-01-15',
    commitmentWindow: '09:00-11:00',
    cardMessage: CARD,
    ribbonText: RIBBON,
  })
  const picking = ((await r.call('stock.listPickings', {})) as unknown as Row[])[0]!
  const everywhere = async () => ({
    production: (await r.call('manufacturing.getProduction', { id: 'sale:so-basket' })).delivery,
    queue: ((await r.call('manufacturing.productionQueue', {})) as unknown as Row[])[0]!.delivery,
    transfer: (await r.call('stock.getPicking', { id: picking.id })).delivery,
  })
  const pages = async (lang: string) =>
    Promise.all(
      [
        '/admin/manufacturing/orders/sale%3Aso-basket',
        `/admin/stock/transfers/${encodeURIComponent(String(picking.id))}/print`,
      ].map(async (path) => {
        const response = await r.app.client.get(`${path}?lang=${lang}`)
        assert.equal(response.status, 200, path)
        return [path, await response.text()] as const
      }),
    )
  // The delivery slip printed to PDF reads the order too, and keeps each line of the card apart.
  const slip = async () => {
    const data = await r.call('stock.getDeliveryReport', { id: picking.id })
    return renderReportHtml(
      compileReport(reports.delivery!.template, 'delivery', 'vi', (key) => key).render(data),
    )
  }
  const first = { day: '2027-01-15', window: '09:00-11:00', cardMessage: CARD, ribbonText: RIBBON }
  const printed = await slip()
  for (const text of ['2027-01-15 · 09:00-11:00', 'Mừng khai trương', 'Chúc hồng phát', RIBBON])
    assert.ok(printed.includes(text), `slip shows ${text}`)
  assert.deepEqual(await everywhere(), { production: first, queue: first, transfer: first })
  for (const [path, html] of await pages('vi'))
    for (const text of [
      '15/01/2027 · 09:00–11:00',
      'Lời thiệp',
      'Mừng khai trương',
      'Chúc hồng phát',
      'Chữ ruy băng',
      RIBBON,
    ])
      assert.ok(html.includes(text), `${path} shows ${text}`)
  for (const [path, html] of await pages('en'))
    for (const text of ['Card message', 'Ribbon text'])
      assert.ok(html.includes(text), `${path} shows ${text}`)

  assert.equal(
    (
      await r.promise('so', {
        commitmentDate: '2027-01-14',
        commitmentWindow: '16:00',
        cardMessage: 'Chúc mừng năm mới',
        ribbonText: null,
      })
    ).ok,
    true,
  )
  const changed = {
    day: '2027-01-14',
    window: '16:00',
    cardMessage: 'Chúc mừng năm mới',
    ribbonText: null,
  }
  assert.deepEqual(await everywhere(), { production: changed, queue: changed, transfer: changed })
  const reprinted = await slip()
  assert.ok(reprinted.includes('2027-01-14 · 16:00') && reprinted.includes('Chúc mừng năm mới'))
  assert.ok(!reprinted.includes(RIBBON), 'a ribbon taken off the order leaves the slip')
  const production = await r.call('manufacturing.getProduction', { id: 'sale:so-basket' })
  assert.equal(new Date(String(production.deadline)).toISOString(), '2027-01-14T09:00:00.000Z')
  for (const [path, html] of await pages('vi')) {
    assert.ok(html.includes('14/01/2027 · 16:00'), path)
    assert.ok(html.includes('Chúc mừng năm mới'), path)
    assert.ok(!html.includes(RIBBON), `${path} dropped the ribbon`)
  }
})

test('order delivery time HTTP: orders and production orders sort by the nearest delivery, with undated ones last', async (t) => {
  const r = await basketShop(t)
  await r.sell('none')
  await r.sell('late', { commitmentDate: '2027-01-20', commitmentWindow: '08:00' })
  await r.sell('noon', { commitmentDate: '2027-01-15', commitmentWindow: '12:00-13:00' })
  await r.sell('early', { commitmentDate: '2027-01-15', commitmentWindow: '07:30' })
  const read = async (page: string, sort: string) => {
    const response = await r.app.client.request(`${page}/read?lang=vi`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ href: `${page}?lang=vi&sort=${sort}` }),
    })
    assert.equal(response.status, 200)
    return ((await response.json()) as { value: { rows: Row[]; columns?: string[] } }).value
  }
  const sales = await read('/admin/sales/orders', 'commitmentDate:asc')
  assert.deepEqual(
    sales.rows.map((row) => row.id),
    ['early', 'noon', 'late', 'none'],
  )
  assert.equal(sales.rows[0]!.delivery, '2027-01-15 · 07:30')
  assert.deepEqual(
    (await read('/admin/sales/orders', 'commitmentDate:desc')).rows.map((row) => row.id),
    ['late', 'noon', 'early', 'none'],
  )

  const made = await read('/admin/manufacturing', 'due:asc')
  assert.deepEqual(
    made.rows.map((row) => row.id),
    ['early', 'noon', 'late', 'none'].map((id) => `sale:${id}-basket`),
  )
  assert.ok(made.columns?.includes('deadline'))
  assert.equal(made.rows[1]!.deadline, '15/01/2027 · 12:00–13:00')
})
