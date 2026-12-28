import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { setup } from './fixtures/sale/commerce.ts'

/** A confirmed order of 1,000 (two at 500) with what invoicing and receiving its money need. */
async function sold(t: TestContext) {
  const r = await setup(t)
  await r.add({ productUomId: 'each', productUomQty: '2', priceUnit: '500' })
  await r.save('sale.confirmOrder', { id: 'order' })
  for (const [id, accountType, reconcile] of [
    ['revenue', 'income', false],
    ['receivable', 'asset_receivable', true],
    ['bank', 'asset_cash', false],
  ] as const)
    await r.save('account.saveAccount', { id, code: id, name: id, accountType, reconcile })
  await r.save('account.saveJournal', { id: 'sales', name: 'Sales', code: 'SAL', type: 'sale' })
  await r.save('account.saveDefaults', { receivableAccountId: 'receivable' })
  await r.save('account.saveJournal', {
    id: 'bank',
    name: 'Ngân hàng',
    code: 'BNK',
    type: 'bank',
    defaultAccountId: 'bank',
  })
  await r.save('sale.savePaymentMethod', { method: 'transfer', journalId: 'bank' })
  const invoice = (id: string) =>
    r.save('sale.createInvoice', {
      id,
      orderId: 'order',
      journalId: 'sales',
      revenueAccountId: 'revenue',
      receivableAccountId: 'receivable',
    })
  const cancel = async () => (await r.call('sale.cancelOrder', { id: 'order' })) as Row
  const state = async () => String(((await r.call('sale.getOrder', { id: 'order' })) as Row).state)
  const sql = (text: string) => r.app.adapter!.all(text)
  const receivable = async () =>
    Number(
      (
        await sql(
          `SELECT COALESCE(SUM(CAST(l.balance AS numeric)), 0) AS total FROM account_move_line l
           JOIN account_move m ON m.id = l."moveId" WHERE l."accountId" = 'receivable' AND m.state = 'posted'`,
        )
      )[0]!.total,
    )
  return { ...r, invoice, cancel, state, sql, receivable }
}

const stillInvoiced = async (r: Awaited<ReturnType<typeof sold>>) => {
  assert.equal((await r.cancel()).ok, false)
  assert.equal(await r.state(), 'sale')
}

test('an order with a draft invoice can be cancelled once that invoice is', async (t) => {
  const r = await sold(t)
  await r.invoice('inv')
  await stillInvoiced(r)
  await r.save('account.cancelMove', { id: 'inv' })
  assert.equal((await r.cancel()).ok, true)
  assert.equal(await r.state(), 'cancel')
})

test('an order with a posted invoice can be cancelled once that invoice is reversed', async (t) => {
  const r = await sold(t)
  await r.invoice('inv')
  await r.save('account.postMove', { id: 'inv' })
  await stillInvoiced(r)
  await r.save('account.reverseMove', { id: 'inv', reversalId: 'inv:reversal' })
  assert.equal((await r.cancel()).ok, true)
  assert.equal(await r.state(), 'cancel')
})

test('a posted credit note for every line releases the order, and the deposit is paid back once', async (t) => {
  const r = await sold(t)
  await r.save('sale.collectDeposit', { id: 'dep', orderId: 'order', method: 'transfer', amount: '1000' })
  await r.invoice('inv')
  await r.save('account.postMove', { id: 'inv' })
  await r.save('account.createInvoice', {
    id: 'credit',
    moveType: 'out_refund',
    journalId: 'sales',
    partnerId: 'buyer',
    description: 'Giảm trừ toàn bộ',
    quantity: '2',
    priceUnit: '500',
    lineAccountId: 'revenue',
    counterpartAccountId: 'receivable',
  })
  // No accounting screen ties a credit note to the order's lines yet; the rule counts one that is tied.
  const [line] = await r.sql(`SELECT id, "productId", "productUomId" FROM sale_order_line`)
  await r.sql(
    `UPDATE account_move_line SET "saleLineId" = '${String(line!.id)}', "productId" = '${String(line!.productId)}',
     "productUomId" = '${String(line!.productUomId)}' WHERE "moveId" = 'credit' AND "accountId" = 'revenue'`,
  )
  await stillInvoiced(r)
  await r.save('account.postMove', { id: 'credit' })
  assert.equal((await r.cancel()).ok, true)

  const refund = { orderId: 'order', sourceId: 'dep', amount: '1000', method: 'transfer', reason: 'Huỷ đơn' }
  const asked = (await r.call('sale.requestOrderRefund', { id: 'back', ...refund })) as Row
  assert.equal(asked.ok, true, JSON.stringify(asked))
  assert.equal(((await r.call('sale.requestOrderRefund', { id: 'twice', ...refund })) as Row).ok, false)
  // Paying it out takes somebody else.
  await r.fixture('user.createUser', {
    id: 'boss',
    login: 'boss',
    password: 'test-password',
    name: 'Boss',
    defaultCompanyId: 'acme',
    superuser: true,
  })
  await r.fixture('user.grantCompany', { id: 'boss-acme', userId: 'boss', companyId: 'acme' })
  await r.app.client.login({ login: 'boss', password: 'test-password' })
  const paid = (await r.call('sale.approveOrderRefund', { id: 'back' })) as Row
  assert.equal(paid.ok, true, JSON.stringify(paid))
  assert.equal(await r.receivable(), 0, 'billed, paid, credited, paid back')
})
