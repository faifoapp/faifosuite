import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  canonicalPaymentAmount,
  formatPaymentInput,
  parsePaymentAmount,
  splitRefundNewestFirst,
} from '../packages/faifosuite/src/modules/sale_backend/screens/order-payments/amount.ts'
import { paymentCommands } from '../packages/faifosuite/src/modules/sale_backend/screens/order-payments/commands.ts'
import { orderPaymentWords } from '../packages/faifosuite/src/modules/sale_backend/screens/order-payments/words.ts'
import { saleOrderHelpFor } from '../packages/faifosuite/src/modules/sale_backend/screens/order/help-content.ts'

test('parsePaymentAmount and canonicalPaymentAmount understand dot-thousands, percentages and decimals', () => {
  assert.equal(canonicalPaymentAmount('2.400.000', 'VND', 2400000n), '2400000')
  assert.equal(canonicalPaymentAmount('400.000', 'VND', 2400000n), '400000')
  assert.equal(canonicalPaymentAmount('1.000', 'VND', 2400000n), '1000')
  assert.equal(canonicalPaymentAmount('500.00', 'VND', 2400000n), '500')
  assert.equal(canonicalPaymentAmount('2.400', 'VND', 2400000n), '2400')
  assert.equal(canonicalPaymentAmount('2,400,000', 'VND', 2400000n), '2400000')
  assert.equal(canonicalPaymentAmount('2 400 000 đ', 'VND', 2400000n), '2400000')
  assert.equal(canonicalPaymentAmount('2400000.00', 'VND', 2400000n), '2400000')
  assert.equal(canonicalPaymentAmount('30%', 'VND', 2400000n), '720000')
  assert.equal(canonicalPaymentAmount('50%', 'VND', 2400000n), '1200000')
  assert.equal(parsePaymentAmount('30%', 'VND', 2400000n)?.isPercent, true)

  assert.equal(canonicalPaymentAmount('1.200,50', 'USD', 200000n), '1200.50')
  assert.equal(canonicalPaymentAmount('1,200.50', 'USD', 200000n), '1200.50')
  assert.equal(canonicalPaymentAmount('1.200', 'USD', 200000n), '1200.00')

  assert.equal(canonicalPaymentAmount('', 'VND', 2400000n), null)
  assert.equal(canonicalPaymentAmount('-500', 'VND', 2400000n), null)
  assert.equal(canonicalPaymentAmount('abc', 'VND', 2400000n), null)
  assert.equal(canonicalPaymentAmount('150%', 'VND', 2400000n), null)

  assert.equal(formatPaymentInput(2400000n, 'VND', 'vi'), '2.400.000')
  assert.equal(formatPaymentInput(2400000n, 'VND', 'en'), '2,400,000')
})

test('the popup forms turn grouped digits into the canonical amount before calling the functions', () => {
  const context = {
    id: 'order',
    data: {
      draftId: 'draft',
      record: { currency: 'VND' },
      orderPayments: {
        currency: 'VND',
        total: '2400000',
        sources: [{ id: 'source', name: 'PT-01', kind: 'deposit', method: 'cash', available: '2400000' }],
      },
    },
  }
  const submit = (command: 'collectPayment' | 'requestRefund', fields: Record<string, string>) => {
    const form = new FormData()
    for (const [name, value] of Object.entries(fields)) form.set(name, value)
    return paymentCommands[command]!.input!(form, context as never, undefined as never) as Record<
      string,
      unknown
    >
  }
  for (const [typed, amount] of [
    ['2.400.000', '2400000'],
    ['400.000', '400000'],
  ] as const) {
    assert.equal(submit('collectPayment', { value: typed, method: 'cash' }).value, amount)
    assert.equal(
      submit('requestRefund', { amount: typed, selectedSourceIds: 'source', reason: 'Sample' }).amount,
      amount,
    )
  }
})

test('splitRefundNewestFirst allocates partial refunds from newest receipt first', () => {
  const sources = [
    { id: 'old', name: 'PT-01', kind: 'deposit', method: 'transfer', available: '720000' },
    { id: 'new', name: 'PT-02', kind: 'deposit', method: 'cash', available: '1680000' },
  ]
  const split = splitRefundNewestFirst(sources, new Set(['old', 'new']), 1900000n, 'VND')
  assert.equal(split.get('new'), 1680000n)
  assert.equal(split.get('old'), 220000n)

  const partialNewestOnly = splitRefundNewestFirst(sources, new Set(['old', 'new']), 500000n, 'VND')
  assert.equal(partialNewestOnly.get('new'), 500000n)
  assert.equal(partialNewestOnly.has('old'), false)
})

test('orderPaymentWords has identical key coverage in vi and en', () => {
  const viKeys = Object.keys(orderPaymentWords.vi).sort()
  const enKeys = Object.keys(orderPaymentWords.en).sort()
  assert.deepEqual(viKeys, enKeys)
  for (const key of viKeys) {
    assert.ok((orderPaymentWords.vi as Record<string, string>)[key]?.trim(), `vi.${key} must be non-empty`)
    assert.ok((orderPaymentWords.en as Record<string, string>)[key]?.trim(), `en.${key} must be non-empty`)
  }
})

test('saleOrderHelpFor adapts VI and EN payment guidance to viewer permissions', () => {
  const fullVi = saleOrderHelpFor('vi', { view: true, collect: true, refund: true, approve: true }).source
  assert.match(fullVi, /Thu tiền và hoàn tiền/)
  assert.match(fullVi, /dán/)
  assert.match(fullVi, /kéo thả/)
  assert.match(fullVi, /hai khoản thu/)
  assert.match(fullVi, /người khác duyệt/)

  const fullEn = saleOrderHelpFor('en', { view: true, collect: true, refund: true, approve: true }).source
  assert.match(fullEn, /Collecting and refunding payments/)
  assert.match(fullEn, /pasting/)
  assert.match(fullEn, /dragging and dropping/)
  assert.match(fullEn, /two or more receipts/)
  assert.match(fullEn, /approval/)

  const viewOnlyVi = saleOrderHelpFor('vi', {
    view: true,
    collect: false,
    refund: false,
    approve: false,
  }).source
  assert.match(viewOnlyVi, /Thu tiền và hoàn tiền/)
  assert.doesNotMatch(viewOnlyVi, /kéo thả/)
  assert.doesNotMatch(viewOnlyVi, /hai khoản thu/)

  const noneEn = saleOrderHelpFor('en', { view: false, collect: false, refund: false, approve: false }).source
  assert.doesNotMatch(noneEn, /Collecting and refunding payments/)
})
