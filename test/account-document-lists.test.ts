// The customer invoice, vendor bill and payment lists: their columns, their rows and their totals.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { ServeContext, Translator } from '@faifoapp/ketjs'
import { customerInvoiceList } from '../packages/faifosuite/src/modules/account_backend/screens/customer-invoices/list.ts'
import type { Request } from '../packages/faifosuite/src/modules/account_backend/screens/document-list/types.ts'
import { paymentList } from '../packages/faifosuite/src/modules/account_backend/screens/payments/list.ts'
import {
  matchingOf,
  vendorBillList,
} from '../packages/faifosuite/src/modules/account_backend/screens/vendor-bills/list.ts'

const _ = ((key: string) => key) as Translator
_.locale = 'vi'
_.has = () => false
_.resolves = _.has
const url = new URL('http://ket.local/')
const req = { method: 'GET', headers: {} } as Request
const context = (allowed: boolean) =>
  ({
    allows: async () => allowed,
    live: async () => ({ functions: { 'purchase.listBillMatches': {} } }),
    call: async () => [{ id: 'open-1' }],
  }) as unknown as ServeContext

const move = {
  id: 'move-1',
  name: 'SAL/2026/00001',
  partnerName: 'ACME',
  accountingDate: '2026-08-27',
  state: 'posted',
  paymentState: 'partial',
  amountTotal: '1234567',
  currency: 'VND',
}

test('an invoice row names its partner, day and states and formats its amount', async () => {
  for (const [list, moveType] of [
    [customerInvoiceList, 'out_invoice'],
    [vendorBillList, 'in_invoice'],
  ] as const) {
    const row = list.view(_, { ...move, moveType })
    assert.equal(row.partner, 'ACME')
    assert.equal(row.date, '2026-08-27')
    assert.equal(row.state, 'posted')
    assert.match(String(row.total), /1[.,]234[.,]567/)
    const columns = await list.columns(_, context(false), url, req)
    const total = columns.find((column) => column.key === 'total')
    assert.equal(total?.kind, 'currency')
    assert.equal(total?.align, 'end')
    const payment = columns.find((column) => column.key === 'payment')?.format
    assert.equal(payment?.kind === 'status' && payment.tones.partial?.tone, 'warning')
    assert.equal(list.open.path, `${list.path}/{id}`)
    const summary = list.summary(_, { total: 1, draft: 0, posted: 1, unpaid: 0 }, null)
    assert.match(summary, /summary\.total: 1 .*summary\.draft: 0 .*summary\.posted: 1 .*summary\.unpaid: 0/)
  }
})

test('the matching column shows only to a reader who may read the matches', async () => {
  const keys = async (allowed: boolean) =>
    (await vendorBillList.columns(_, context(allowed), url, req)).map((column) => column.key)
  assert.ok((await keys(true)).includes('matching'))
  assert.ok(!(await keys(false)).includes('matching'))
  assert.equal(matchingOf({ status: 'mismatch', held: true }), 'held')
  assert.equal(matchingOf({ status: 'mismatch', held: false }), 'mismatch')
  assert.equal(matchingOf({ status: 'none', held: false }), '—')
})

test('a payment opens the entry it wrote, and open items are counted only for who may read them', async () => {
  const payment = {
    id: 'payment-1',
    name: 'PAY/1',
    moveId: 'payment-1:move',
    paymentType: 'inbound',
    partnerType: 'customer',
    partnerName: 'ACME',
    accountingDate: '2026-08-27',
    amount: '125000',
    currency: 'VND',
    state: 'reversed',
  }
  const row = paymentList.view(_, payment)
  assert.deepEqual(paymentList.open, { path: '/admin/accounting/entries/{id}', idField: 'moveId' })
  assert.equal(row.moveId, 'payment-1:move')
  const state = (await paymentList.columns(_, context(true), url, req)).find(
    (column) => column.key === 'state',
  )
  assert.equal(state?.format?.kind === 'status' && state.format.tones.reversed?.tone, 'warning')
  const summary = async (allowed: boolean) =>
    paymentList.summary(
      _,
      { total: 1, inbound: 1, outbound: 0 },
      await paymentList.extraTotal!(_, context(allowed), url, req),
    )
  assert.match(await summary(true), /summary\.total: 1 .*summary\.inbound: 1 .*summary\.open: 1$/)
  assert.doesNotMatch(await summary(false), /summary\.open/)
})
