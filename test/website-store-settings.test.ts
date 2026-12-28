import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row, Scope } from '@faifoapp/ketjs'
import { createTestDeployment, type TestDeployment } from '@faifoapp/ketjs/testing'
import { postgresAdapter } from '@faifoapp/ketjs-postgres'
import { faifosuite } from '../apps/faifosuite/deployment.ts'

const scope: Scope = { company: 'default', companies: ['default', 'other'], branches: null }
const elsewhere: Scope = { company: 'other', companies: ['default', 'other'], branches: null }
const DELIVERY = {
  customerName: 'Lan Anh',
  customerPhone: '0912 345 678',
  address: '12 Lý Thái Tổ, Hoàn Kiếm',
}

type Result = { ok: boolean; errors?: Array<{ field?: string; code?: string }> }
type Selling = {
  sites: Array<{
    siteId: string
    missing: string[]
    version: string
    settings: null | {
      id: string
      pricelistId: string | null
      active: boolean
      chatPrices: boolean
    }
  }>
  pricelists: Array<{ id: string; active: boolean }>
  chat: { state: 'none' | 'one' | 'unmarked'; pricelistId: string | null }
}
type Envelope<T> = { data: T; error: { code: string; message: string } | null }

const pgAdminUrl = process.env.KET_TEST_PG
let databases = 0

// SQLite by default. `KET_TEST_PG` gives each case a PostgreSQL database of its own, where two
// saves really do run at once.
const start = async (t: TestContext): Promise<TestDeployment> => {
  if (!pgAdminUrl) {
    const app = await createTestDeployment(faifosuite, { worker: false })
    t.after(() => app.close())
    return app
  }
  const admin = postgresAdapter(pgAdminUrl, { max: 1 })
  await admin.open()
  databases += 1
  const database = `ket_store_settings_${process.pid}_${databases}`
  await admin.exec(`CREATE DATABASE "${database}"`)
  const url = new URL(pgAdminUrl)
  url.pathname = `/${database}`
  const app = await createTestDeployment(faifosuite, { worker: false, env: { DATABASE_URL: url.toString() } })
  t.after(async () => {
    await app.close()
    await admin.exec(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`)
    await admin.close()
  })
  return app
}

const boot = async (t: TestContext) => {
  const e2e = await start(t)
  const call = (name: string, input: Record<string, unknown>, at: Scope = scope) =>
    e2e.fixture.call(name, input, { scope: at }).then((result) => (result as { value: unknown }).value)
  await call('partner.savePartner', { id: 'company-partner', kind: 'company', name: 'Ket Retail' })
  await call('company.saveCompany', { id: 'default', partnerId: 'company-partner', currency: 'VND' })
  await call('uom.saveUnit', { id: 'unit', name: 'Cái', relativeFactor: '1', sequence: 10, active: true })
  await call('stock.saveWarehouse', { id: 'main', name: 'Kho chính', code: 'WH' })
  for (const id of ['retail', 'second'])
    await call('website.saveSite', { id, name: id, title: id, defaultLocale: 'vi', theme: 'theme_retail' })
  await call('product.saveTemplate', {
    id: 'bag',
    name: 'Túi canvas',
    type: 'goods',
    uomId: 'unit',
    listPrice: '250000',
    saleOk: true,
    purchaseOk: true,
  })
  await call('product.saveVariant', { id: 'bag-natural', templateId: 'bag', defaultCode: 'BAG' })
  await call('website_retail.saveCatalogItem', {
    id: 'retail:bag',
    siteId: 'retail',
    productId: 'bag-natural',
    active: true,
    position: 10,
  })
  const pricelist = async (id: string, price: string, active = true, at: Scope = scope) => {
    await call('pricing.savePricelist', { id, name: id, currency: 'VND', sequence: 10, active }, at)
    await call(
      'pricing.savePricelistItem',
      { id: `${id}:all`, pricelistId: id, appliedOn: '3_global', computePrice: 'fixed', fixedPrice: price },
      at,
    )
  }
  await pricelist('usual', '200000')
  await pricelist('opening', '150000')
  const save = async (siteId: string, input: Record<string, unknown> = {}, at: Scope = scope) =>
    (await call(
      'website_retail.saveStoreSettings',
      {
        id: `${siteId}:store`,
        siteId,
        warehouseId: 'main',
        defaultUomId: 'unit',
        pricelistId: 'usual',
        orderPolicy: 'quotation',
        active: true,
        ...input,
      },
      at,
    )) as Result
  const selling = async () => (await call('website_retail.sellingSettings', {})) as Selling
  const siteOf = async (siteId: string) => (await selling()).sites.find((row) => row.siteId === siteId)!
  return { e2e, call, pricelist, save, selling, siteOf }
}

const refusedField = (result: Result) => {
  assert.equal(result.ok, false, JSON.stringify(result))
  return result.errors?.[0]?.field
}

test('store settings: a site without settings says what is missing', async (t) => {
  const { save, siteOf } = await boot(t)
  const before = await siteOf('retail')
  assert.equal(before.settings, null)
  assert.equal(before.version, '')
  assert.deepEqual(before.missing, ['warehouse', 'unit'])
  assert.equal((await save('retail')).ok, true)
  const after = await siteOf('retail')
  assert.deepEqual(after.missing, [])
  assert.equal(after.settings?.pricelistId, 'usual')
})

test('store settings: an archived price list or another company’s is refused', async (t) => {
  const { call, pricelist, save, siteOf } = await boot(t)
  await pricelist('ended', '100000', false)
  assert.equal(refusedField(await save('retail', { pricelistId: 'ended' })), 'pricelistId')
  await pricelist('theirs', '100000', true, elsewhere)
  assert.equal(refusedField(await save('retail', { pricelistId: 'theirs' })), 'pricelistId')
  assert.equal((await siteOf('retail')).settings, null)

  // A list archived after it was chosen does not stop the store from being paused.
  assert.equal((await save('retail')).ok, true)
  await call('pricing.savePricelist', {
    id: 'usual',
    name: 'usual',
    currency: 'VND',
    sequence: 10,
    active: false,
  })
  assert.equal((await save('retail', { active: false })).ok, true)
  assert.equal(refusedField(await save('retail', { active: true })), 'pricelistId')
})

test('store settings: one website per company prices chat orders', async (t) => {
  const { save, selling, siteOf } = await boot(t)
  await save('retail')
  await save('second', { pricelistId: 'opening' })
  assert.deepEqual((await selling()).chat, { state: 'unmarked', pricelistId: null })
  await save('retail', { chatPrices: true })
  assert.deepEqual((await selling()).chat, { state: 'one', pricelistId: 'usual' })
  await save('second', { pricelistId: 'opening', chatPrices: true })
  assert.equal((await siteOf('retail')).settings?.chatPrices, false)
  assert.equal((await siteOf('second')).settings?.chatPrices, true)
  assert.deepEqual((await selling()).chat, { state: 'one', pricelistId: 'opening' })
})

test('store settings: the second of two people saving is told', async (t) => {
  const { save, siteOf } = await boot(t)
  await save('retail')
  const seen = (await siteOf('retail')).version
  assert.equal((await save('retail', { pricelistId: 'opening', expectedVersion: seen })).ok, true)
  const late = await save('retail', { active: false, expectedVersion: seen })
  assert.equal(refusedField(late), 'expectedVersion')
  const now = await siteOf('retail')
  assert.equal(now.settings?.pricelistId, 'opening')
  assert.equal(now.settings?.active, true)

  // Two people setting up the same site for the first time: the second is told as well.
  assert.equal((await save('second', { expectedVersion: '' })).ok, true)
  assert.equal(
    refusedField(await save('second', { id: 'second:other', expectedVersion: '' })),
    'expectedVersion',
  )
})

const channel = async <T>(
  e2e: TestDeployment,
  path: string,
  init: RequestInit & { cart?: string; key?: string } = {},
): Promise<{ status: number; body: Envelope<T> }> => {
  const headers: Record<string, string> = { 'x-channel-realm': 'site:default:retail' }
  if (init.body) headers['content-type'] = 'application/json'
  if (init.cart) headers['x-cart-token'] = init.cart
  if (init.key) headers['idempotency-key'] = init.key
  const response = await e2e.client.request(`/api/customer/v1/${path}`, { ...init, headers })
  return { status: response.status, body: (await response.json()) as Envelope<T> }
}

type Cart = { total: string; lines: Array<{ unitPrice: string }> }

const fill = async (e2e: TestDeployment) => {
  const started = await channel<{ cartToken: string }>(e2e, 'retail/carts', {
    method: 'POST',
    body: JSON.stringify({}),
  })
  const cart = started.body.data.cartToken
  const filled = await channel<Cart>(e2e, 'retail/cart/lines', {
    method: 'PUT',
    cart,
    body: JSON.stringify({ productId: 'bag-natural', quantity: '2' }),
  })
  assert.equal(filled.status, 200, JSON.stringify(filled.body))
  return { cart, total: filled.body.data.total }
}

const checkout = (e2e: TestDeployment, cart: string, key: string) =>
  channel<{ id: string }>(e2e, 'retail/checkout', {
    method: 'POST',
    cart,
    key,
    body: JSON.stringify(DELIVERY),
  })

test('store settings: a new price list reaches the cart before the order, never behind it', async (t) => {
  const { e2e, call, save } = await boot(t)
  await save('retail')
  const amountOf = async (orderId: string) =>
    Number(((await call('sale.getOrder', { id: orderId })) as Row).amountTotal)

  const early = await fill(e2e)
  const placed = await checkout(e2e, early.cart, 'early')
  assert.equal(placed.status, 201, JSON.stringify(placed.body))

  const shown = await fill(e2e)
  assert.equal(shown.total, '400000')
  const unread = await fill(e2e)
  await save('retail', { pricelistId: 'opening' })

  // The shopper who looks again sees the new price and orders at it.
  const read = await channel<Cart>(e2e, 'retail/cart', { cart: shown.cart })
  assert.equal(read.body.data.total, '300000')
  assert.equal(read.body.data.lines[0]!.unitPrice, '150000')
  const after = await checkout(e2e, shown.cart, 'shown')
  assert.equal(after.status, 201, JSON.stringify(after.body))
  assert.equal(await amountOf(after.body.data.id), 300000)

  // The one who does not is stopped, told why, and then sees it.
  const stopped = await checkout(e2e, unread.cart, 'unread')
  assert.equal(stopped.status, 409, JSON.stringify(stopped.body))
  assert.equal(stopped.body.error?.code, 'website_retail.cartPriceChanged')
  const refreshed = await channel<Cart>(e2e, 'retail/cart', { cart: unread.cart })
  assert.equal(refreshed.body.data.total, '300000')
  // A key answers once, refusals included: the next attempt carries a new one.
  const again = await checkout(e2e, unread.cart, 'unread-again')
  assert.equal(again.status, 201, JSON.stringify(again.body))
  assert.equal(await amountOf(again.body.data.id), 300000)

  // An order already placed keeps the price it was placed at.
  assert.equal(await amountOf(placed.body.data.id), 400000)
})

test('store settings: the list, its price filter and order and the product page follow the new list', async (t) => {
  const { e2e, call, save } = await boot(t)
  await call('product.saveTemplate', {
    id: 'mug',
    name: 'Ly men',
    type: 'goods',
    uomId: 'unit',
    listPrice: '180000',
    saleOk: true,
    purchaseOk: true,
  })
  await call('product.saveVariant', { id: 'mug-white', templateId: 'mug', defaultCode: 'MUG' })
  await call('website_retail.saveCatalogItem', {
    id: 'retail:mug',
    siteId: 'retail',
    productId: 'mug-white',
    active: true,
    position: 20,
  })
  for (const [id, templateId] of [
    ['bag-listing', 'bag'],
    ['mug-listing', 'mug'],
  ])
    await call('website_retail.saveListing', { id, siteId: 'retail', templateId, slug: templateId })
  // The new list puts only the bag on offer, under the mug.
  await call('pricing.savePricelist', { id: 'offer', name: 'offer', currency: 'VND', sequence: 10 })
  await call('pricing.savePricelistItem', {
    id: 'offer:bag',
    pricelistId: 'offer',
    appliedOn: '1_product',
    templateId: 'bag',
    computePrice: 'fixed',
    fixedPrice: '90000',
  })
  await save('retail', { pricelistId: null })

  const cards = async (query: string) => {
    const read = await channel<{ items: Array<{ slug: string; price: string }> }>(
      e2e,
      `retail/catalog/products?${query}`,
    )
    assert.equal(read.status, 200, JSON.stringify(read.body))
    return read.body.data.items.map((card) => `${card.slug}:${card.price}`)
  }
  const pageOf = async () =>
    (await channel<{ price: string }>(e2e, 'retail/products/bag-natural')).body.data.price
  assert.deepEqual(await cards('sort=price_asc'), ['mug:180000', 'bag:250000'])
  assert.deepEqual(await cards('maxPrice=100000'), [])
  assert.equal(await pageOf(), '250000')

  await save('retail', { pricelistId: 'offer' })
  assert.deepEqual(await cards('sort=price_asc'), ['bag:90000', 'mug:180000'])
  assert.deepEqual(await cards('maxPrice=100000'), ['bag:90000'])
  assert.equal(await pageOf(), '90000')
})

// A rule can say the price in more ways than a fixed amount; each must reach the order as the cart
// showed it. A percentage keeps the base on the order line beside a discount, a rule for one unit is
// matched by the line's unit, and a combo keeps its price beside a zero-priced parent line.
for (const [name, rule, shown] of [
  ['a percentage', { computePrice: 'percentage', percentPrice: '20' }, 400000],
  ['one unit', { computePrice: 'fixed', fixedPrice: '180000', uomId: 'unit' }, 360000],
] as const)
  test(`store settings: a price list by ${name} orders at the cart’s price`, async (t) => {
    const { e2e, call, save } = await boot(t)
    await call('pricing.savePricelist', { id: 'ruled', name: 'ruled', currency: 'VND', sequence: 10 })
    const saved = (await call('pricing.savePricelistItem', {
      id: 'ruled:all',
      pricelistId: 'ruled',
      appliedOn: '1_product',
      templateId: 'bag',
      ...rule,
    })) as Result
    assert.equal(saved.ok, true, JSON.stringify(saved))
    await save('retail', { pricelistId: 'ruled' })

    const cart = await fill(e2e)
    assert.equal(Number(cart.total), shown)
    const placed = await checkout(e2e, cart.cart, 'ruled')
    assert.equal(placed.status, 201, JSON.stringify(placed.body))
    const order = (await call('sale.getOrder', { id: placed.body.data.id })) as Row
    assert.equal(Number(order.amountTotal), shown)
  })

// A combo is one cart line, but the order writes a zero-priced parent line with the items under it.
for (const [name, rule, shown] of [
  ['a fixed price', { computePrice: 'fixed', fixedPrice: '280000' }, 560000],
  ['a percentage', { computePrice: 'percentage', percentPrice: '20' }, 480000],
] as const)
  test(`store settings: a combo priced by ${name} orders at the cart’s price`, async (t) => {
    const { e2e, call, save } = await boot(t)
    const done = async (fn: string, input: Record<string, unknown>) => {
      const result = (await call(fn, input)) as Result
      assert.notEqual(result.ok, false, `${fn}: ${JSON.stringify(result)}`)
    }
    await done('product.saveCombo', {
      id: 'choice',
      name: 'Lựa chọn',
      items: [{ productId: 'bag-natural', extraPrice: '0' }],
    })
    await done('product.saveRecord', {
      id: 'set',
      name: 'Bộ quà',
      defaultCode: 'SET',
      type: 'combo',
      uomId: 'unit',
      listPrice: '300000',
      saleOk: true,
      comboIds: ['choice'],
    })
    await done('website_retail.saveCatalogItem', {
      id: 'retail:set',
      siteId: 'retail',
      productId: 'set:default',
      active: true,
      position: 20,
    })
    await done('pricing.savePricelist', { id: 'ruled', name: 'ruled', currency: 'VND', sequence: 10 })
    await done('pricing.savePricelistItem', {
      id: 'ruled:set',
      pricelistId: 'ruled',
      appliedOn: '1_product',
      templateId: 'set',
      ...rule,
    })
    await save('retail', { pricelistId: 'ruled' })

    const started = await channel<{ cartToken: string }>(e2e, 'retail/carts', {
      method: 'POST',
      body: JSON.stringify({}),
    })
    const cart = started.body.data.cartToken
    const filled = await channel<Cart>(e2e, 'retail/cart/lines', {
      method: 'PUT',
      cart,
      body: JSON.stringify({ productId: 'set:default', quantity: '2' }),
    })
    assert.equal(filled.status, 200, JSON.stringify(filled.body))
    assert.equal(Number(filled.body.data.total), shown)
    const placed = await checkout(e2e, cart, 'combo')
    assert.equal(placed.status, 201, JSON.stringify(placed.body))
    const order = (await call('sale.getOrder', { id: placed.body.data.id })) as Row
    assert.equal(Number(order.amountTotal), shown)
  })

test('store settings: saves made at the same moment leave one chat website and lose no save', async (t) => {
  const { save, selling, siteOf } = await boot(t)
  const marked = async () =>
    (await selling()).sites.filter((site) => site.settings?.chatPrices === true).length

  // Neither website has settings yet, so there is no settings row for either save to wait on.
  const first = await Promise.all([
    save('retail', { chatPrices: true }),
    save('second', { chatPrices: true }),
  ])
  assert.deepEqual(
    first.map((result) => result.ok),
    [true, true],
    JSON.stringify(first),
  )
  assert.equal(await marked(), 1)

  for (let round = 0; round < 10; round++) {
    const both = await Promise.all([
      save('retail', { chatPrices: true }),
      save('second', { chatPrices: true }),
    ])
    assert.deepEqual(
      both.map((result) => result.ok),
      [true, true],
      JSON.stringify(both),
    )
    assert.equal(await marked(), 1)
  }

  // Two people who opened the same website: one saves, the other is told.
  const expectedVersion = (await siteOf('retail')).version
  const same = await Promise.all([
    save('retail', { expectedVersion, pricelistId: 'opening' }),
    save('retail', { expectedVersion, orderPolicy: 'confirm' }),
  ])
  assert.deepEqual(same.map((result) => result.ok).sort(), [false, true], JSON.stringify(same))
  assert.equal(refusedField(same.find((result) => !result.ok)!), 'expectedVersion')
})
