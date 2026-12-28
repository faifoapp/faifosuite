import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { setup } from './fixtures/sale/commerce.ts'

/** An order of 1000, one branch fund and one bank account, with or without a reconcilable clearing account. */
async function awaiting(t: TestContext, reconcilable = false) {
  const r = await setup(t)
  await r.add({ productUomId: 'each', productUomQty: '2', priceUnit: '500' })
  await r.save('sale.confirmOrder', { id: 'order' })
  await r.save('company.saveBranch', { id: 'branch', companyId: 'acme', name: 'Branch', code: 'BR' })
  for (const [id, accountType] of [
    ['cash', 'asset_cash'],
    ['bank', 'asset_cash'],
    ['receivable', 'asset_receivable'],
    ['employee', 'asset_current'],
    ['advance', 'liability_current'],
    ['transit', 'asset_current'],
    ['clearing', 'asset_current'],
  ] as const)
    await r.save('account.saveAccount', {
      id,
      code: id,
      name: id,
      accountType,
      reconcile: id === 'receivable' || (id === 'clearing' && reconcilable),
    })
  for (const [id, type] of [
    ['cash', 'cash'],
    ['bank', 'bank'],
  ])
    await r.save('account.saveJournal', { id, name: id, code: id, type, defaultAccountId: id })
  await r.save('account.saveBankAccount', {
    id: 'bank',
    name: 'Bank',
    journalId: 'bank',
    liquidityAccountId: 'bank',
    clearingAccountId: 'clearing',
    suspenseAccountId: 'employee',
    currency: 'VND',
  })
  const fund = await r.save('sale.saveBranchFund', {
    branchId: 'root:acme',
    journalId: 'cash',
    receivableAccountId: 'receivable',
    employeeAccountId: 'employee',
    advanceAccountId: 'advance',
    transitAccountId: 'transit',
    cashLimit: '1000',
    differenceLimit: '50',
  })
  const confirm = (input: Row) =>
    r.call('sale.confirmOrderTransfer', {
      orderId: 'order',
      fundId: fund.id,
      bankAccountId: 'bank',
      ...input,
    })
  const totals = async () => (await r.call('sale.getCollectionWorkspace', { orderId: 'order' })).totals as Row
  const rows = async () => (await r.call('sale.getCollectionWorkspace', { orderId: 'order' })).rows as Row[]
  const lines = () =>
    r.app.adapter!.all(
      'SELECT "accountId", "debit", "credit", "partnerId" FROM account_move_line ORDER BY id',
    )
  return { ...r, fund, confirm, totals, rows, lines }
}
const error = (row: Row) => (row.errors as Row[] | undefined)?.[0]?.messageKey

test('confirm transfer: what came is received and posted at once, and a repeat writes nothing more', async (t) => {
  const r = await awaiting(t)
  const first = await r.confirm({ id: 'came', amount: '600' })
  assert.equal(first.ok, true, JSON.stringify(first))
  assert.deepEqual(await r.totals(), { received: '600', pending: '0', remaining: '400', currency: 'VND' })
  const lines = await r.lines()
  assert.equal(lines.length, 2)
  assert(lines.some((row) => row.accountId === 'bank' && String(row.debit) === '600'))
  assert(lines.some((row) => row.accountId === 'receivable' && String(row.credit) === '600'))
  const row = (await r.rows())[0]!
  assert.deepEqual([row.method, row.state, row.confirmedAmount], ['bank', 'received', '600'])
  assert.equal((await r.confirm({ id: 'came', amount: '600' })).duplicate, true)
  assert.equal(error(await r.confirm({ id: 'came', amount: '500' })), 'sale.collection.error.reused')
  assert.equal((await r.lines()).length, 2)
})

test('confirm transfer: two requests at the same moment leave one receipt', async (t) => {
  const r = await awaiting(t)
  const both = await Promise.all([
    r.confirm({ id: 'came', amount: '600' }),
    r.confirm({ id: 'came', amount: '600' }),
  ])
  assert.deepEqual(
    both.map((row) => row.ok),
    [true, true],
  )
  assert.equal((await r.lines()).length, 2)
  assert.equal((await r.totals()).received, '600')
})

test('confirm transfer: more than the order needs is refused until somebody accepts the excess', async (t) => {
  const r = await awaiting(t)
  assert.equal(error(await r.confirm({ id: 'came', amount: '1200' })), 'sale.collection.error.excess')
  assert.equal((await r.lines()).length, 0)
  const accepted = await r.confirm({ id: 'came', amount: '1200', acceptExcess: true })
  assert.equal(accepted.ok, true, JSON.stringify(accepted))
  assert.equal(accepted.excess, '200')
  assert.deepEqual(await r.totals(), { received: '1200', pending: '0', remaining: '0', currency: 'VND' })
})

test('confirm transfer: it answers the promise on the same account, which stops counting', async (t) => {
  const r = await awaiting(t)
  await r.save('sale.collectOrderPayment', {
    id: 'promise',
    orderId: 'order',
    fundId: r.fund.id,
    method: 'bank',
    bankAccountId: 'bank',
    amount: '700',
  })
  assert.equal((await r.confirm({ id: 'came', amount: '1000' })).ok, true)
  assert.deepEqual(await r.totals(), { received: '1000', pending: '0', remaining: '0', currency: 'VND' })
  assert.equal((await r.rows()).find((row) => row.id === 'promise')?.state, 'withdrawn')
})

test('confirm transfer: a refusal leaves the promise and the books as they were', async (t) => {
  const r = await awaiting(t)
  await r.save('sale.collectOrderPayment', {
    id: 'promise',
    orderId: 'order',
    fundId: r.fund.id,
    method: 'bank',
    bankAccountId: 'bank',
    amount: '700',
  })
  assert.equal(error(await r.confirm({ id: 'came', amount: '1500' })), 'sale.collection.error.excess')
  assert.equal(error(await r.confirm({ id: 'came', amount: '0' })), 'sale.collection.error.amount')
  assert.deepEqual(await r.totals(), { received: '0', pending: '700', remaining: '300', currency: 'VND' })
  assert.equal((await r.lines()).length, 0)
})

test('confirm transfer: a reconcilable clearing account waits for the statement line', async (t) => {
  const r = await awaiting(t, true)
  assert.equal((await r.confirm({ id: 'came', amount: '1000' })).ok, true)
  assert((await r.lines()).some((row) => row.accountId === 'clearing' && String(row.debit) === '1000'))
})
