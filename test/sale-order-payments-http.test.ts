import { createHash } from 'node:crypto'
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test, type TestContext } from 'node:test'
import { compose, migrateOne, sqliteAdapter, type Row } from '@faifoapp/ketjs'
import {
  account,
  address,
  company,
  partner,
  pricing,
  product,
  sale,
  stock,
  storage,
  uom,
  user,
} from 'faifosuite'
import { setup } from './fixtures/sale/commerce.ts'

// Minimal valid 1x1 PNG (synthetic test fixture, never a real screenshot).
const PNG_BYTES = Buffer.from(
  '89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000a49444154789c63000100000500010d0a2db40000000049454e44ae426082',
  'hex',
)
const PDF_BYTES = Buffer.from('%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n', 'utf8')

async function paymentEnv(t: TestContext, opts: { qty?: string; price?: string; secondLine?: boolean } = {}) {
  const r = await setup(t)
  await r.add({ productUomId: 'each', productUomQty: opts.qty ?? '4', priceUnit: opts.price ?? '600000' })
  if (opts.secondLine) {
    await r.add({ productUomId: 'each', productUomQty: '2', priceUnit: '300000' })
  }
  await r.save('sale.confirmOrder', { id: 'order' })

  for (const [id, code, accountType, reconcile] of [
    ['revenue', '5111', 'income', false],
    ['receivable', '131', 'asset_receivable', true],
    ['cash-acc', '1111', 'asset_cash', false],
    ['bank-acc', '1121', 'asset_cash', false],
    ['cod-acc', '1112', 'asset_cash', false],
    ['staff-cash', '1113', 'asset_current', false],
    ['advance', '1311', 'liability_current', false],
    ['transit', '1131', 'asset_current', false],
  ] as const)
    await r.save('account.saveAccount', { id, code, name: id, accountType, reconcile })

  await r.save('account.saveJournal', { id: 'sales', name: 'Sales', code: 'SAL', type: 'sale' })
  await r.save('account.saveDefaults', { receivableAccountId: 'receivable' })
  await r.save('account.saveJournal', {
    id: 'cash',
    name: 'Tiền mặt',
    code: 'CSH',
    type: 'cash',
    defaultAccountId: 'cash-acc',
  })
  await r.save('account.saveJournal', {
    id: 'bank',
    name: 'Ngân hàng',
    code: 'BNK',
    type: 'bank',
    defaultAccountId: 'bank-acc',
  })
  await r.save('account.saveJournal', {
    id: 'cod',
    name: 'COD',
    code: 'COD',
    type: 'cash',
    defaultAccountId: 'cod-acc',
  })
  await r.save('sale.savePaymentMethod', { method: 'cash', journalId: 'cash' })
  await r.save('sale.savePaymentMethod', { method: 'transfer', journalId: 'bank' })
  await r.save('sale.savePaymentMethod', { method: 'cod', journalId: 'cod' })

  const createPostedInvoice = async (id: string, date: string, qty?: number) => {
    const order = (await r.call('sale.getOrder', { id: 'order' })) as Row
    const line = ((order.lines as Row[]) ?? [])[0]!
    if (qty != null) {
      await r.save('account.createInvoice', {
        id,
        moveType: 'out_invoice',
        journalId: 'sales',
        partnerId: 'buyer',
        invoiceDate: `${date}T12:00:00.000Z`,
        accountingDate: date,
        description: `Invoice ${id}`,
        quantity: String(qty),
        priceUnit: String(line.priceUnit),
        lineAccountId: 'revenue',
        counterpartAccountId: 'receivable',
      })
      await r.app.adapter!.run(
        `UPDATE account_move_line SET "saleLineId" = ?, "productId" = ?, "productUomId" = ? WHERE "moveId" = ? AND "accountId" = 'revenue'`,
        [line.id, line.productId, line.productUomId, id],
      )
    } else {
      await r.save('sale.createInvoice', {
        id,
        orderId: 'order',
        journalId: 'sales',
        revenueAccountId: 'revenue',
        receivableAccountId: 'receivable',
        invoiceDate: `${date}T12:00:00.000Z`,
      })
    }
    await r.save('account.postMove', { id })
  }

  const uploadProof = async (
    orderId: string,
    bytes: Buffer = PNG_BYTES,
    filename = 'transfer-sample.png',
    mimetype = 'image/png',
  ) => {
    const form = new FormData()
    form.set('file', new File([new Uint8Array(bytes)], filename, { type: mimetype }))
    const response = await r.app.client.post(`/admin/sales/record/${orderId}/payment-proof`, form)
    const body = (await response.json()) as Row
    return { status: response.status, body }
  }

  const sql = (query: string, params: unknown[] = []) => r.app.adapter!.all(query, params)
  return { ...r, createPostedInvoice, uploadProof, sql }
}

test('auto recordOrderPayment applies to no invoice, partial invoice, full invoice and multiple invoices oldest-first with one move and one row', async (t) => {
  // 1) No invoice -> stays deposit, 1 move, 1 OrderPayment row
  {
    const r = await paymentEnv(t, { qty: '4', price: '600000' })
    const res = (await r.call('sale.recordOrderPayment', {
      id: 'pay-no-inv',
      orderId: 'order',
      value: '2400000',
      method: 'cash',
    })) as Row
    assert.equal(res.ok, true, JSON.stringify(res))
    assert.equal(res.applied, '0')
    assert.equal(res.unapplied, '2400000')
    const rows = await r.sql(
      `SELECT id, kind, amount, "paymentId" FROM sale_order_payment WHERE "orderId" = 'order'`,
    )
    assert.equal(rows.length, 1)
    assert.equal(rows[0]!.kind, 'deposit')
    const moves = await r.sql(`SELECT id FROM account_move WHERE "moveType" = 'entry'`)
    assert.equal(moves.length, 1)
  }

  // 2) Partial posted invoice -> applies to invoice, remainder stays deposit on the same single move & row
  {
    const r = await paymentEnv(t, { qty: '4', price: '600000' })
    await r.createPostedInvoice('inv-part', '2026-12-20', 2) // 1,200,000 of 2,400,000
    const res = (await r.call('sale.recordOrderPayment', {
      id: 'pay-part',
      orderId: 'order',
      value: '2400000',
      method: 'cash',
    })) as Row
    assert.equal(res.ok, true, JSON.stringify(res))
    assert.equal(res.applied, '1200000')
    assert.equal(res.unapplied, '1200000')
    const rows = await r.sql(`SELECT id, kind, amount FROM sale_order_payment WHERE "orderId" = 'order'`)
    assert.equal(rows.length, 1)
    assert.equal(rows[0]!.kind, 'invoice')
    const moves = await r.sql(`SELECT id FROM account_move WHERE "moveType" = 'entry'`)
    assert.equal(moves.length, 1)
    const [inv] = await r.sql(`SELECT "paymentState" FROM account_move WHERE id = 'inv-part'`)
    assert.equal(inv!.paymentState, 'paid')
    const summary = (await r.call('sale.getOrderPayments', { orderId: 'order' })) as Row
    assert.equal(summary.applied, '1200000')
    assert.equal(summary.unapplied, '1200000')
    assert.equal(summary.remaining, '0')
  }

  // 3) Full posted invoice -> applies fully, 0 unapplied, 1 move & 1 row
  {
    const r = await paymentEnv(t, { qty: '4', price: '600000' })
    await r.createPostedInvoice('inv-full', '2026-12-20')
    const res = (await r.call('sale.recordOrderPayment', {
      id: 'pay-full',
      orderId: 'order',
      value: '2400000',
      method: 'cash',
    })) as Row
    assert.equal(res.ok, true, JSON.stringify(res))
    assert.equal(res.applied, '2400000')
    assert.equal(res.unapplied, '0')
    const [inv] = await r.sql(`SELECT "paymentState" FROM account_move WHERE id = 'inv-full'`)
    assert.equal(inv!.paymentState, 'paid')
    const moves = await r.sql(`SELECT id FROM account_move WHERE "moveType" = 'entry'`)
    assert.equal(moves.length, 1)
  }

  // 4) Multiple posted invoices -> applies oldest first, remainder stays deposit, 1 move & 1 row
  {
    const r = await paymentEnv(t, { qty: '4', price: '600000' })
    await r.createPostedInvoice('inv-newer', '2026-12-22', 1) // 600,000
    await r.createPostedInvoice('inv-older', '2026-12-18', 1) // 600,000
    const res = (await r.call('sale.recordOrderPayment', {
      id: 'pay-multi',
      orderId: 'order',
      value: '900000',
      method: 'cash',
    })) as Row
    assert.equal(res.ok, true, JSON.stringify(res))
    assert.equal(res.applied, '900000')
    assert.equal(res.unapplied, '0')
    const [older] = await r.sql(
      `SELECT "amountResidual" FROM account_move_line WHERE id = 'inv-older:counterpart'`,
    )
    const [newer] = await r.sql(
      `SELECT "amountResidual" FROM account_move_line WHERE id = 'inv-newer:counterpart'`,
    )
    assert.equal(Number(older!.amountResidual), 0, 'oldest invoice settled first')
    assert.equal(Number(newer!.amountResidual), 300000, 'newer invoice partially settled with remainder')
    const moves = await r.sql(`SELECT id FROM account_move WHERE "moveType" = 'entry'`)
    assert.equal(moves.length, 1)
  }

  // 5) Legacy explicit kind='deposit' and kind='invoice' preserve previous behavior
  {
    const r = await paymentEnv(t, { qty: '4', price: '600000' })
    await r.createPostedInvoice('inv-1', '2026-12-20', 1) // 600,000
    const overInvoice = (await r.call('sale.recordOrderPayment', {
      id: 'legacy-inv-over',
      orderId: 'order',
      kind: 'invoice',
      basis: 'amount',
      value: '700000',
      method: 'cash',
    })) as Row
    assert.equal(overInvoice.ok, false)
    assert.equal((overInvoice.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.invoiceBalance')

    const explicitDeposit = (await r.call('sale.recordOrderPayment', {
      id: 'legacy-dep',
      orderId: 'order',
      kind: 'deposit',
      basis: 'amount',
      value: '600000',
      method: 'cash',
    })) as Row
    assert.equal(explicitDeposit.ok, true)
    assert.equal(explicitDeposit.applied, '0', 'explicit deposit does not auto-apply to open invoice')
    const [invLine] = await r.sql(
      `SELECT "amountResidual" FROM account_move_line WHERE id = 'inv-1:counterpart'`,
    )
    assert.equal(Number(invLine!.amountResidual), 600000)
  }
})

test('bank transfer requires reference or valid private proof attachment owned by the collector and order', async (t) => {
  const r = await paymentEnv(t)

  // Missing both reference and proof -> refused with dedicated error, nothing written
  const missingBoth = (await r.call('sale.recordOrderPayment', {
    id: 'tr-missing',
    orderId: 'order',
    value: '600000',
    method: 'transfer',
  })) as Row
  assert.equal(missingBoth.ok, false)
  assert.equal((missingBoth.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.transferProof')
  assert.equal((await r.sql(`SELECT id FROM sale_order_payment`)).length, 0)

  // Reference only -> succeeds
  const refOnly = (await r.call('sale.recordOrderPayment', {
    id: 'tr-ref',
    orderId: 'order',
    value: '400000',
    method: 'transfer',
    reference: 'FT-001',
  })) as Row
  assert.equal(refOnly.ok, true)

  // Invalid upload MIME type and oversized upload rejected by upload route
  const badType = await r.uploadProof('order', Buffer.from('<svg></svg>'), 'bad.svg', 'image/svg+xml')
  assert.equal(badType.status, 422)
  const tooBig = await r.uploadProof('order', Buffer.alloc(5 * 1024 * 1024 + 10, 1), 'big.png', 'image/png')
  assert.equal(tooBig.status, 413)

  // The declared type is not enough: the bytes must be of that format.
  for (const [bytes, mimetype] of [
    [Buffer.from('<svg></svg>'), 'image/png'],
    [PNG_BYTES, 'application/pdf'],
    [PDF_BYTES, 'image/jpeg'],
    [Buffer.from('RIFF0000WAVE'), 'image/webp'],
  ] as const) {
    const disguised = await r.uploadProof('order', bytes, 'disguised', mimetype)
    assert.equal(disguised.status, 422, `${mimetype} ${JSON.stringify(disguised.body)}`)
  }

  // Valid proof upload (PNG) -> transfer succeeds with proof only (no reference)
  const uploaded = await r.uploadProof('order', PNG_BYTES, 'proof-1.png', 'image/png')
  assert.equal(uploaded.status, 201, JSON.stringify(uploaded.body))
  const proofOnly = (await r.call('sale.recordOrderPayment', {
    id: 'tr-proof',
    orderId: 'order',
    value: '500000',
    method: 'transfer',
    proofAttachmentId: uploaded.body.id,
  })) as Row
  assert.equal(proofOnly.ok, true, JSON.stringify(proofOnly))

  // Valid PDF proof upload also accepted
  const uploadedPdf = await r.uploadProof('order', PDF_BYTES, 'receipt.pdf', 'application/pdf')
  assert.equal(uploadedPdf.status, 201)
  const pdfOk = (await r.call('sale.recordOrderPayment', {
    id: 'tr-pdf',
    orderId: 'order',
    value: '300000',
    method: 'transfer',
    proofAttachmentId: uploadedPdf.body.id,
  })) as Row
  assert.equal(pdfOk.ok, true)

  // Reusing the same attachment on another payment -> refused
  const reusedProof = (await r.call('sale.recordOrderPayment', {
    id: 'tr-reuse-proof',
    orderId: 'order',
    value: '200000',
    method: 'transfer',
    proofAttachmentId: uploaded.body.id,
  })) as Row
  assert.equal(reusedProof.ok, false)
  assert.equal((reusedProof.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.proof')

  // Public attachment -> refused
  await r.save('storage.createAttachment', {
    id: 'att-public',
    name: 'pub.png',
    resModel: 'sale.Order',
    resId: 'order',
    kind: 'stored',
    storeKey: `blobs/acme/${'a'.repeat(2)}/${'a'.repeat(64)}`,
    mimetype: 'image/png',
    size: 100,
    checksum: 'a'.repeat(64),
    public: true,
    createdAt: new Date().toISOString(),
  })
  const pubRefused = (await r.call('sale.recordOrderPayment', {
    id: 'tr-pub',
    orderId: 'order',
    value: '100000',
    method: 'transfer',
    proofAttachmentId: 'att-public',
  })) as Row
  assert.equal(pubRefused.ok, false)
  assert.equal((pubRefused.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.proof')

  // Attachment for a different order -> refused
  await r.save('storage.createAttachment', {
    id: 'att-other-order',
    name: 'other.png',
    resModel: 'sale.Order',
    resId: 'other-order',
    kind: 'stored',
    storeKey: `blobs/acme/${'b'.repeat(2)}/${'b'.repeat(64)}`,
    mimetype: 'image/png',
    size: 100,
    checksum: 'b'.repeat(64),
    public: false,
    createdAt: new Date().toISOString(),
  })
  const otherOrderRefused = (await r.call('sale.recordOrderPayment', {
    id: 'tr-other-order',
    orderId: 'order',
    value: '100000',
    method: 'transfer',
    proofAttachmentId: 'att-other-order',
  })) as Row
  assert.equal(otherOrderRefused.ok, false)
  assert.equal((otherOrderRefused.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.proof')

  // Attachment uploaded by another user -> refused
  const otherUserProof = await r.uploadProof('order', PNG_BYTES, 'by-admin.png', 'image/png')
  assert.equal(otherUserProof.status, 201)
  await r.fixture('user.createUser', {
    id: 'seller-2',
    login: 'seller-2',
    password: 'test-password',
    name: 'Seller Two',
    defaultCompanyId: 'acme',
    superuser: true,
  })
  await r.fixture('user.grantCompany', { id: 's2-acme', userId: 'seller-2', companyId: 'acme' })
  await r.app.client.login({ login: 'seller-2', password: 'test-password' })
  const wrongUploader = (await r.call('sale.recordOrderPayment', {
    id: 'tr-wrong-uploader',
    orderId: 'order',
    value: '100000',
    method: 'transfer',
    proofAttachmentId: otherUserProof.body.id,
  })) as Row
  assert.equal(wrongUploader.ok, false)
  assert.equal((wrongUploader.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.proof')
})

test('retry idempotency with proof and concurrent collection protection return new remaining balance', async (t) => {
  const r = await paymentEnv(t, { qty: '4', price: '600000' }) // total 2,400,000
  const uploaded = await r.uploadProof('order', PNG_BYTES, 'retry.png', 'image/png')
  assert.equal(uploaded.status, 201)

  const payload = {
    id: 'pay-retry-1',
    orderId: 'order',
    value: '1000000',
    method: 'transfer',
    proofAttachmentId: uploaded.body.id,
  }
  const first = (await r.call('sale.recordOrderPayment', payload)) as Row
  const second = (await r.call('sale.recordOrderPayment', payload)) as Row
  assert.equal(first.ok, true)
  assert.equal(second.ok, true)
  assert.equal(second.id, first.id)
  const rowsAfterRetry = await r.sql(`SELECT id FROM sale_order_payment WHERE "orderId" = 'order'`)
  assert.equal(rowsAfterRetry.length, 1, 'retry with proof must not create a second receipt')

  // Concurrent second collector: two concurrent 1,400,000 requests on remaining 1,400,000 -> only one succeeds
  const [a, b] = (await Promise.all([
    r.call('sale.recordOrderPayment', { id: 'race-a', orderId: 'order', value: '1400000', method: 'cash' }),
    r.call('sale.recordOrderPayment', { id: 'race-b', orderId: 'order', value: '1400000', method: 'cash' }),
  ])) as [Row, Row]
  const succeeded = [a, b].filter((res) => res.ok === true)
  const failed = [a, b].filter((res) => res.ok === false)
  assert.equal(succeeded.length, 1)
  assert.equal(failed.length, 1)
  assert.equal((failed[0]!.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.exceeds')
  assert.equal(((failed[0]!.errors as Row[])[0]!.params as Row).remaining, '0')
  assert.equal(failed[0]!.remaining, '0')
})

test('the functions keep the decimal contract and still recognise a receipt recorded before proofs', async (t) => {
  const r = await paymentEnv(t, { qty: '4', price: '600000' })
  const args = {
    id: 'legacy',
    orderId: 'order',
    kind: 'deposit',
    basis: 'amount',
    value: '100.000',
    method: 'cash',
    date: '2026-12-20',
  }
  // The server sends the order page without the popups, so none can be posted before the script runs.
  const page = await r.app.client.get('/admin/sales/orders/order')
  assert.equal(page.status, 200)
  assert.doesNotMatch(await page.text(), /data-sale-pay-dialog/u)

  // "100.000" is the decimal one hundred here; only the popup reads grouped digits.
  assert.equal(((await r.call('sale.recordOrderPayment', args)) as Row).ok, true)
  const [row] = await r.sql(
    `SELECT amount, "actorId", "requestHash" FROM sale_order_payment WHERE id = 'legacy'`,
  )
  assert.equal(Number(row!.amount), 100)
  // The hash a receipt carried before the proof field existed, so its retry is not refused.
  const legacyHash = createHash('sha256')
    .update(
      JSON.stringify(['order', row!.actorId, 'deposit', 'amount', '100.000', 'cash', '2026-12-20', '', '']),
    )
    .digest('hex')
  assert.equal(row!.requestHash, legacyHash)
  assert.deepEqual(await r.call('sale.recordOrderPayment', args), { ok: true, id: 'legacy' })

  const refund = (await r.call('sale.requestOrderRefund', {
    id: 'legacy-refund',
    orderId: 'order',
    sourceId: ((await r.call('sale.getOrderPayments', { orderId: 'order' })) as { sources: Row[] })
      .sources[0]!.id,
    amount: '40.000',
    reason: 'Sample reason',
  })) as Row
  assert.equal(refund.ok, true, JSON.stringify(refund))
  const [refunded] = await r.sql(`SELECT amount FROM sale_order_payment WHERE id = 'legacy-refund'`)
  assert.equal(Number(refunded!.amount), -40)
})

test('multi-source refund allocates newest-first atomically, is idempotent, rejects COD on new requests and preserves legacy COD approvals', async (t) => {
  const r = await paymentEnv(t, { qty: '4', price: '600000' }) // total 2,400,000
  // Two receipts: older transfer 720,000 then newer cash 1,680,000
  await r.save('sale.recordOrderPayment', {
    id: 'rcpt-1',
    orderId: 'order',
    value: '720000',
    method: 'transfer',
    date: '2026-12-20',
    reference: 'CK-01',
  })
  await r.save('sale.recordOrderPayment', {
    id: 'rcpt-2',
    orderId: 'order',
    value: '1680000',
    method: 'cash',
    date: '2026-12-22',
  })

  const before = (await r.call('sale.getOrderPayments', { orderId: 'order' })) as Row
  const sources = before.sources as Row[]
  assert.equal(sources.length, 2)
  assert.equal(sources[0]!.method, 'transfer')
  assert.equal(sources[1]!.method, 'cash')
  const [srcOld, srcNew] = sources.map((s) => String(s.id))

  // COD refund rejected (both single-source and multi-source)
  const codSingle = (await r.call('sale.requestOrderRefund', {
    id: 'ref-cod-1',
    orderId: 'order',
    sourceId: srcNew,
    amount: '100000',
    method: 'cod',
    reason: 'Hàng lỗi',
  })) as Row
  assert.equal(codSingle.ok, false)
  assert.equal((codSingle.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.refundMethod')

  const codMulti = (await r.call('sale.requestOrderRefund', {
    id: 'ref-cod-2',
    orderId: 'order',
    sourceIds: [srcOld, srcNew],
    amount: '100000',
    method: 'cod',
    reason: 'Hàng lỗi',
  })) as Row
  assert.equal(codMulti.ok, false)
  assert.equal((codMulti.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.refundMethod')

  // Atomic refusal when exceeding total refundable -> nothing written
  const over = (await r.call('sale.requestOrderRefund', {
    id: 'ref-over',
    orderId: 'order',
    sourceIds: [srcOld, srcNew],
    amount: '2500000',
    useOriginalMethods: true,
    reason: 'Thu dư',
  })) as Row
  assert.equal(over.ok, false)
  assert.equal((over.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.refundLimit')
  assert.equal((await r.sql(`SELECT id FROM sale_order_payment WHERE kind = 'refund'`)).length, 0)

  // Partial multi-source refund: 1,900,000 -> deducts 1,680,000 from newest (cash) + 220,000 from oldest (transfer)
  const multiInput = {
    id: 'ref-batch-1',
    orderId: 'order',
    sourceIds: [srcOld, srcNew],
    amount: '1900000',
    useOriginalMethods: true,
    reason: 'Giao thiếu hàng',
  }
  const asked = (await r.call('sale.requestOrderRefund', multiInput)) as Row
  assert.equal(asked.ok, true, JSON.stringify(asked))
  assert.equal((asked.ids as string[]).length, 2)

  // Retry with same id does NOT create duplicates
  const retried = (await r.call('sale.requestOrderRefund', multiInput)) as Row
  assert.equal(retried.ok, true)
  assert.deepEqual(retried.ids, asked.ids)

  const refunds = await r.sql(
    `SELECT id, "sourceId", method, amount, state, approval FROM sale_order_payment WHERE kind = 'refund' ORDER BY amount`,
  )
  assert.equal(refunds.length, 2)
  const bySource = new Map(refunds.map((row) => [String(row.sourceId), row]))
  assert.equal(bySource.get(srcNew!)!.amount, '-1680000', 'newest receipt deducted in full first')
  assert.equal(bySource.get(srcNew!)!.method, 'cash')
  assert.equal(bySource.get(srcOld!)!.amount, '-220000', 'older receipt takes remaining 220,000')
  assert.equal(bySource.get(srcOld!)!.method, 'transfer')
  assert.equal(bySource.get(srcNew!)!.state, 'requested')
  assert.equal(bySource.get(srcNew!)!.approval, 'pending')

  // Self-approval still refused; another user can approve
  const selfApprove = (await r.call('sale.approveOrderRefund', { id: refunds[0]!.id })) as Row
  assert.equal(selfApprove.ok, false)
  assert.equal((selfApprove.errors as Row[])[0]!.messageKey, 'sale.error.orderPayment.approval')

  // Legacy COD refund row inserted before this change can still be approved by another user
  await r.app.adapter!.run(
    `INSERT INTO sale_order_payment (id, "companyId", "orderId", kind, state, approval, "sourceId", method, amount, currency, date, note, "actorId", "requestHash", "createdAt")
     VALUES ('legacy-cod-refund', 'acme', 'order', 'refund', 'requested', 'pending', ?, 'cod', '-100000', 'VND', '2026-12-20', 'Legacy COD', 'admin', 'legacy-hash', '2026-12-20T00:00:00.000Z')`,
    [srcOld],
  )
  await r.fixture('user.createUser', {
    id: 'approver',
    login: 'approver',
    password: 'test-password',
    name: 'Approver',
    defaultCompanyId: 'acme',
    superuser: true,
  })
  await r.fixture('user.grantCompany', { id: 'app-acme', userId: 'approver', companyId: 'acme' })
  await r.app.client.login({ login: 'approver', password: 'test-password' })
  const approvedLegacyCod = (await r.call('sale.approveOrderRefund', { id: 'legacy-cod-refund' })) as Row
  assert.equal(approvedLegacyCod.ok, true, JSON.stringify(approvedLegacyCod))
})

test('a company with a branch cash fund collects the rest in one go and refunds both sources their own way', async (t) => {
  const r = await paymentEnv(t, { qty: '2', price: '500000' }) // total 1,000,000
  const fund = (await r.save('sale.saveBranchFund', {
    branchId: 'root:acme',
    journalId: 'cash',
    receivableAccountId: 'receivable',
    employeeAccountId: 'staff-cash',
    advanceAccountId: 'advance',
    transitAccountId: 'transit',
    cashLimit: '10000000',
    differenceLimit: '50000',
  })) as Row
  assert.equal(((await r.call('sale.getOrder', { id: 'order' })) as Row).collectionEnabled, true)
  await r.save('sale.collectOrderPayment', {
    id: 'fund-col-1',
    orderId: 'order',
    fundId: fund.id,
    method: 'cash',
    amount: '400000',
  })

  const over = (await r.call('sale.recordOrderPayment', {
    id: 'fund-over',
    orderId: 'order',
    value: '700000',
    method: 'cash',
  })) as Row
  assert.equal(over.ok, false)
  assert.equal(over.remaining, '600000')
  await r.save('sale.recordOrderPayment', {
    id: 'fund-rest',
    orderId: 'order',
    value: '600000',
    method: 'cash',
  })

  const paid = (await r.call('sale.getOrderPayments', { orderId: 'order' })) as Row
  const sources = paid.sources as Row[]
  assert.equal(sources.length, 2)
  const asked = (await r.call('sale.requestOrderRefund', {
    id: 'fund-refund',
    orderId: 'order',
    sourceIds: sources.map((source) => String(source.id)),
    amount: '1000000',
    useOriginalMethods: true,
    reason: 'Khách huỷ đơn',
  })) as Row
  assert.equal(asked.ok, true, JSON.stringify(asked))
  assert.equal((asked.ids as string[]).length, 2)
})

test('getOrderPayments reports method for collection sources and proof route enforces strict access control', async (t) => {
  const r = await paymentEnv(t, { qty: '2', price: '500000' })
  // Create branch fund & collect via sale.Collection (cash)
  const fund = (await r.save('sale.saveBranchFund', {
    branchId: 'root:acme',
    journalId: 'cash',
    receivableAccountId: 'receivable',
    employeeAccountId: 'staff-cash',
    advanceAccountId: 'advance',
    transitAccountId: 'transit',
    cashLimit: '10000000',
    differenceLimit: '50000',
  })) as Row
  await r.save('sale.collectOrderPayment', {
    id: 'col-cash-1',
    orderId: 'order',
    fundId: fund.id,
    method: 'cash',
    amount: '400000',
  })

  // Also record a transfer payment with proof attachment
  const uploaded = await r.uploadProof('order', PNG_BYTES, 'proof-auth.png', 'image/png')
  assert.equal(uploaded.status, 201)
  await r.save('sale.recordOrderPayment', {
    id: 'pay-with-proof',
    orderId: 'order',
    value: '600000',
    method: 'transfer',
    proofAttachmentId: uploaded.body.id,
  })

  // Collection source reports method='cash' (not undefined)
  const payments = (await r.call('sale.getOrderPayments', { orderId: 'order' })) as Row
  const colSource = (payments.sources as Row[]).find((s) => s.method === 'cash')
  assert.ok(colSource, `expected collection source with method=cash, got ${JSON.stringify(payments.sources)}`)

  // Reconcile queue also exposes proof summary
  const queue = (await r.call('sale.listPaymentsToReconcile', {})) as Row
  const qItem = (queue.items as Row[]).find((item) => item.id === 'pay-with-proof')
  assert.equal((qItem?.proof as Row)?.id, uploaded.body.id)

  // Authorized viewer (admin / order worker) can download proof privately
  const okRes = await r.app.client.get('/admin/sales/payments/pay-with-proof/proof')
  assert.equal(okRes.status, 200)
  assert.equal(okRes.headers.get('cache-control'), 'private, no-store')
  assert.equal(okRes.headers.get('x-content-type-options'), 'nosniff')
  assert.deepEqual(Buffer.from(await okRes.arrayBuffer()), PNG_BYTES)

  // Unauthenticated caller -> refused (no public link)
  const anon = r.app.client.anonymous()
  const anonProof = await anon.get('/admin/sales/payments/pay-with-proof/proof')
  assert.notEqual(anonProof.status, 200)
  const anonRawFile = await anon.get(`/files/${String(uploaded.body.id)}`)
  assert.equal(anonRawFile.status, 404, 'proof attachment must never be public')

  // Another salesperson who does NOT own this order -> refused (404)
  await r.save('user.saveRole', { id: 'other-sales', name: 'Other Sales' })
  for (const fnKey of ['sale.getOrder', 'sale.getOrderPayments', 'sale.getOrderPaymentProof'])
    await r.save('user.grantFunction', { id: `os-${fnKey}`, roleId: 'other-sales', fnKey })
  await r.fixture('user.createUser', {
    id: 'other-sales',
    login: 'other-sales',
    password: 'test-password',
    name: 'Other Sales',
    defaultCompanyId: 'acme',
  })
  await r.fixture('user.grantCompany', { id: 'os-acme', userId: 'other-sales', companyId: 'acme' })
  await r.save('user.assignRole', { id: 'os-role', userId: 'other-sales', roleId: 'other-sales' })
  await r.app.client.login({ login: 'other-sales', password: 'test-password' })
  const forbiddenSales = await r.app.client.get('/admin/sales/payments/pay-with-proof/proof')
  assert.equal(forbiddenSales.status, 404)

  // Accountant (has sale.listPaymentsToReconcile + sale.getOrderPaymentProof) -> allowed (200)
  await r.app.client.login({ login: 'owner', password: 'test-password' })
  await r.save('user.saveRole', { id: 'acc-role', name: 'Accountant' })
  for (const fnKey of ['sale.listPaymentsToReconcile', 'sale.getOrderPaymentProof'])
    await r.save('user.grantFunction', { id: `acc-${fnKey}`, roleId: 'acc-role', fnKey })
  await r.fixture('user.createUser', {
    id: 'acc-user',
    login: 'acc-user',
    password: 'test-password',
    name: 'Accountant',
    defaultCompanyId: 'acme',
  })
  await r.fixture('user.grantCompany', { id: 'acc-acme', userId: 'acc-user', companyId: 'acme' })
  await r.save('user.assignRole', { id: 'acc-assign', userId: 'acc-user', roleId: 'acc-role' })
  await r.app.client.login({ login: 'acc-user', password: 'test-password' })
  const accRes = await r.app.client.get('/admin/sales/payments/pay-with-proof/proof')
  assert.equal(accRes.status, 200)
  assert.deepEqual(Buffer.from(await accRes.arrayBuffer()), PNG_BYTES)

  // User in another company -> refused (404)
  await r.app.client.login({ login: 'owner', password: 'test-password' })
  await r.fixture('partner.savePartner', { id: 'other-co-partner', name: 'Other Co', kind: 'company' })
  await r.fixture('company.saveCompany', { id: 'beta', partnerId: 'other-co-partner', currency: 'VND' })
  await r.fixture('user.createUser', {
    id: 'beta-admin',
    login: 'beta-admin',
    password: 'test-password',
    name: 'Beta Admin',
    defaultCompanyId: 'beta',
    superuser: true,
  })
  await r.fixture('user.grantCompany', { id: 'ba-beta', userId: 'beta-admin', companyId: 'beta' })
  await r.app.client.login({ login: 'beta-admin', password: 'test-password' })
  const crossCompany = await r.app.client.get('/admin/sales/payments/pay-with-proof/proof?company=beta')
  assert.equal(crossCompany.status, 404)
})

test('additive schema migration preserves existing OrderPayment and Attachment rows', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'ket-order-payment-migration-'))
  try {
    const adapter = sqliteAdapter(join(dir, 'legacy.db'))
    await adapter.open()
    try {
      // Simulate the previous manifest without proofAttachmentId on sale.OrderPayment and without createdBy on storage.Attachment
      const legacyOrderPayment = {
        ...sale.models!.OrderPayment!,
        fields: Object.fromEntries(
          Object.entries(sale.models!.OrderPayment!.fields).filter(([k]) => k !== 'proofAttachmentId'),
        ),
        indexes: Object.fromEntries(
          Object.entries(sale.models!.OrderPayment!.indexes ?? {}).filter(([k]) => k !== 'proof'),
        ),
      }
      const legacyAttachment = {
        ...storage.models!.Attachment!,
        fields: Object.fromEntries(
          Object.entries(storage.models!.Attachment!.fields).filter(([k]) => k !== 'createdBy'),
        ),
      }
      const legacySale = { ...sale, models: { ...sale.models!, OrderPayment: legacyOrderPayment } }
      const legacyStorage = { ...storage, models: { ...storage.models!, Attachment: legacyAttachment } }
      const baseModules = [address, partner, company, user, uom, product, pricing, stock, account]
      const oldManifest = compose([...baseModules, legacyStorage, legacySale], {
        headless: true,
        companies: true,
      })
      await migrateOne(adapter, oldManifest)
      await adapter.run(
        `INSERT INTO sale_order_payment (id, "companyId", "orderId", kind, state, method, amount, currency, date, "requestHash", "createdAt")
         VALUES ('old-pay-1', 'acme', 'order-1', 'deposit', 'recorded', 'cash', '500000', 'VND', '2026-12-01', 'hash-1', '2026-12-01T00:00:00.000Z')`,
      )
      const newManifest = compose([...baseModules, storage, sale], { headless: true, companies: true })
      const ops = await migrateOne(adapter, newManifest)
      assert.ok(ops.length > 0, 'migration should add the new optional columns and index')
      const [preserved] = await adapter.all(
        `SELECT id, "proofAttachmentId" FROM sale_order_payment WHERE id = 'old-pay-1'`,
      )
      assert.equal(preserved?.id, 'old-pay-1')
      assert.equal(preserved?.proofAttachmentId, null)
    } finally {
      await adapter.close()
    }
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})
