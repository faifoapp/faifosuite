// A customer's location holds goods but never reserves them: a return takes what its delivery
// shipped, and completing it leaves nothing held behind.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { setup } from './fixtures/sale/commerce.ts'
import { seed as seedDelivery } from './fixtures/stock/delivery.ts'
import { sql } from './fixtures/stock/landed-costs.ts'

async function seed(t: TestContext, tracking: 'none' | 'lot' = 'none') {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2030-01-31T05:00:00.000Z') })
  const r = await setup(t)
  await r.save('stock.configureProduct', { templateId: 'goods', isStorable: true, tracking })
  await r.save('product.setCost', { productId: r.productId, standardPrice: '1000' })
  await r.save('stock.saveLocation', { id: 'count', name: 'Count', usage: 'inventory' })
  const book = async (id: string, countedQuantity: string, lotId?: string) => {
    const result = await r.call('stock.adjustInventory', {
      id,
      productId: r.productId,
      locationId: 'wh:stock',
      inventoryLocationId: 'count',
      countedQuantity,
      productUomId: 'each',
      ...(lotId ? { lotId } : {}),
    })
    assert.equal(result.ok, true, JSON.stringify(result))
  }
  if (tracking === 'none') await book('opening', '10')
  else
    for (const [lot, quantity] of [
      ['lot-a', '2'],
      ['lot-b', '8'],
    ] as const) {
      await r.save('stock.createLot', { id: lot, productId: r.productId, name: lot })
      await book(`opening-${lot}`, quantity, lot)
    }

  const movesOf = async (pickingId: string) =>
    (await r.call('stock.getPicking', { id: pickingId })).moves as Row[]
  /** Confirm, reserve and ship a new transfer of `quantity` between two locations. */
  const transfer = async (id: string, pickingTypeId: string, quantity: string, ends: Row = {}) => {
    await r.save('stock.createPicking', { id, name: id, pickingTypeId, ...ends })
    await r.save('stock.addMove', {
      id: `${id}-move`,
      pickingId: id,
      name: 'Goods',
      productId: r.productId,
      productUomId: 'each',
      productUomQty: quantity,
    })
    await r.save('stock.confirmPicking', { id })
    if (pickingTypeId !== 'wh:incoming') await r.save('stock.reserveMove', { id: `${id}-move` })
  }
  const complete = (id: string) => r.call('stock.completePicking', { id, createBackorder: false })
  const deliver = async (id: string, quantity: string) => {
    await transfer(id, 'wh:outgoing', quantity)
    const result = await complete(id)
    assert.equal(result.ok, true, JSON.stringify(result))
  }
  const createReturn = async (returnId: string, id: string, quantity?: string) => {
    const lines = quantity ? { lines: [{ moveId: (await movesOf(id))[0]!.id, quantity }] } : {}
    const result = await r.call('stock.createReturn', { id, returnId, ...lines })
    assert.equal(result.ok, true, JSON.stringify(result))
    await r.save('stock.confirmPicking', { id: returnId })
  }
  const reserve = async (pickingId: string) => {
    for (const move of await movesOf(pickingId)) await r.save('stock.reserveMove', { id: move.id })
  }
  const linesOf = async (pickingId: string) =>
    (
      await r.app.adapter!.all(
        sql(`SELECT "lotId", quantity, "locationId" FROM stock_move_line WHERE "pickingId" = ?`),
        [pickingId],
      )
    )
      .map((row) => [row.lotId ?? null, Number(row.quantity)])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
  const quants = async (locationId: string) =>
    (
      await r.app.adapter!.all(
        sql(`SELECT "lotId", quantity, "reservedQuantity" FROM stock_quant WHERE "locationId" = ?`),
        [locationId],
      )
    )
      .map((row) => [row.lotId ?? null, Number(row.quantity), Number(row.reservedQuantity)])
      .sort((a, b) => String(a[0]).localeCompare(String(b[0])))
  const customer = async () => {
    const [row] = await r.app.adapter!.all(
      sql(`SELECT id FROM stock_location WHERE usage = ? AND "companyId" = ?`),
      ['customer', 'acme'],
    )
    return quants(String(row!.id))
  }
  return {
    ...r,
    book,
    transfer,
    complete,
    deliver,
    createReturn,
    reserve,
    linesOf,
    quants,
    customer,
    movesOf,
  }
}

test('a product delivered once comes back whole and leaves nothing held at the customer', async (t) => {
  const r = await seed(t)
  await r.deliver('out', '3')
  await r.createReturn('back', 'out')
  await r.reserve('back')
  assert.equal((await r.call('stock.getPicking', { id: 'back' })).state, 'assigned')
  assert.deepEqual(await r.linesOf('back'), [[null, 3]])
  assert.deepEqual(await r.customer(), [[null, 3, 0]])

  const result = await r.complete('back')
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(await r.customer(), [[null, 0, 0]])
  assert.deepEqual(await r.quants('wh:stock'), [[null, 10, 0]])
})

test('each return of a lot takes the lots its own delivery shipped', async (t) => {
  const r = await seed(t, 'lot')
  // FEFO ships lot A (2) and one of lot B first, then lot B alone.
  await r.deliver('first', '3')
  await r.deliver('second', '2')
  await r.createReturn('back-second', 'second')
  await r.createReturn('back-first', 'first')
  await r.reserve('back-second')
  await r.reserve('back-first')
  assert.deepEqual(await r.linesOf('back-second'), [['lot-b', 2]])
  assert.deepEqual(await r.linesOf('back-first'), [
    ['lot-a', 2],
    ['lot-b', 1],
  ])
  assert.equal((await r.complete('back-second')).ok, true)
  assert.equal((await r.complete('back-first')).ok, true)
  assert.deepEqual(await r.customer(), [
    ['lot-a', 0, 0],
    ['lot-b', 0, 0],
  ])
  assert.deepEqual(await r.quants('wh:stock'), [
    ['lot-a', 2, 0],
    ['lot-b', 8, 0],
  ])
})

test('editing a lot leaves the lines of an open return and of a receipt as they are', async (t) => {
  const r = await seed(t, 'lot')
  await r.deliver('out', '3')
  await r.createReturn('back', 'out')
  await r.reserve('back')
  await r.transfer('receipt', 'wh:incoming', '1')
  await r.save('stock.saveMoveLine', {
    id: 'receipt-line',
    moveId: 'receipt-move',
    quantity: '1',
    lotId: 'lot-a',
  })
  const lot = (id: string, changes: Row) =>
    r.save('stock.saveLot', { id, productId: r.productId, name: id, ...changes })
  await r.save('stock.createLot', { id: 'lot-c', productId: r.productId, name: 'lot-c' })
  await lot('lot-a', { expirationDate: '2030-03-01' })
  await lot('lot-a', { quarantined: true, reason: 'check' })
  await lot('lot-b', { active: false })

  assert.deepEqual(await r.linesOf('back'), [
    ['lot-a', 2],
    ['lot-b', 1],
  ])
  assert.deepEqual(await r.linesOf('receipt'), [['lot-a', 1]])
  const result = await r.complete('back')
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(await r.customer(), [
    ['lot-a', 0, 0],
    ['lot-b', 0, 0],
  ])
  assert.deepEqual(await r.quants('wh:stock'), [
    ['lot-a', 2, 0],
    ['lot-b', 8, 0],
  ])
})

test('partial, repeated and re-made returns of two orders hold nothing at the customer', async (t) => {
  const r = await seed(t)
  await r.deliver('first', '3')
  await r.deliver('second', '2')
  const step = async (returnId: string, from: string, quantity: string | undefined, left: number) => {
    await r.createReturn(returnId, from, quantity)
    await r.reserve(returnId)
    const result = await r.complete(returnId)
    assert.equal(result.ok, true, JSON.stringify(result))
    assert.deepEqual(await r.customer(), [[null, left, 0]], returnId)
  }
  await step('part', 'first', '1', 4)
  await r.createReturn('dropped', 'first')
  await r.reserve('dropped')
  await r.save('stock.cancelPicking', { id: 'dropped' })
  assert.deepEqual(await r.customer(), [[null, 4, 0]])
  await step('again', 'first', '1', 3)
  await step('rest', 'first', undefined, 2)
  await step('other', 'second', undefined, 0)
  assert.deepEqual(await r.quants('wh:stock'), [[null, 10, 0]])
})

test('a reservation left at the customer does not block the next return and is cleared by it', async (t) => {
  const r = await seed(t)
  await r.deliver('out', '3')
  await r.createReturn('back', 'out')
  await r.app.adapter!.run(
    sql(
      `UPDATE stock_quant SET "reservedQuantity" = ? WHERE "locationId" IN (SELECT id FROM stock_location WHERE usage = ?)`,
    ),
    ['3', 'customer'],
  )
  await r.reserve('back')
  assert.deepEqual(await r.linesOf('back'), [[null, 3]])
  const result = await r.complete('back')
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(await r.customer(), [[null, 0, 0]])
})

test('goods sent back to a supplier are not held there by the next receipt', async (t) => {
  const r = await seed(t)
  const [supplier] = await r.app.adapter!.all(
    sql(`SELECT id FROM stock_location WHERE usage = ? AND "companyId" = ?`),
    ['supplier', 'acme'],
  )
  await r.transfer('to-supplier', 'wh:outgoing', '4', { locationDestId: supplier!.id })
  assert.equal((await r.complete('to-supplier')).ok, true)
  await r.transfer('receipt', 'wh:incoming', '4')
  await r.reserve('receipt')
  assert.deepEqual(await r.quants(String(supplier!.id)), [[null, 4, 0]])
  const result = await r.complete('receipt')
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(await r.quants(String(supplier!.id)), [[null, 0, 0]])
  assert.deepEqual(await r.quants('wh:stock'), [[null, 10, 0]])
})

test('a failed parcel of the only order of a product comes back onto the shelf', async (t) => {
  const r = await seedDelivery(t)
  const rows = (text: string, args: unknown[]) => r.app.adapter!.all(sql(text), args)
  const customer = () =>
    rows(
      `SELECT q.quantity, q."reservedQuantity" FROM stock_quant q JOIN stock_location l ON l.id = q."locationId" WHERE l.usage = ?`,
      ['customer'],
    ).then((found) => found.map((row) => [Number(row.quantity), Number(row.reservedQuantity)]))
  await r.save('stock.saveCarrier', { id: 'ghn', codModes: ['carrier'] })
  await r.ship()
  await r.save('stock.failShipment', { id: 'parcel', reason: 'Buyer absent' })
  await r.save('stock.returnShipment', { id: 'parcel' })
  const returnId = String(((await r.shipment()).returnPicking as Row).id)
  await r.save('stock.confirmPicking', { id: returnId })
  for (const move of (await r.call('stock.getPicking', { id: returnId })).moves as Row[])
    await r.save('stock.reserveMove', { id: move.id })
  const result = await r.call('stock.completePicking', { id: returnId, createBackorder: false })
  assert.equal(result.ok, true, JSON.stringify(result))
  assert.deepEqual(await customer(), [[0, 0]])
})
