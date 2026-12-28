import type { Ctx, Row } from '@faifoapp/ketjs'
import { AccountingCommandRefused } from '../../account/transaction-stages.ts'
import { ledgerOf } from '../../account/ledger.ts'
import { compareDecimals, minorText, moneyMinor, percentOfMinor } from '../../account/money.ts'
import { collectionDay, collectionTotals } from '../collection/collections.ts'
import { invoiceLinesOf, now } from '../functions/shared.ts'
import { applyDepositHandler } from '../invoice/deposits-functions.ts'
import { resolvePaymentMethod } from '../payment-method/methods.ts'
import { ours, oursIn } from '../shared/scope.ts'
import {
  linkReceipt,
  paymentCommand,
  paymentError,
  paymentOrder,
  paymentText,
  postPayment,
  requestHash,
} from './shared.ts'

export const PROOF_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp', 'application/pdf'])
export const MAX_PROOF_BYTES = 5 * 1024 * 1024

export async function openInvoices(ctx: Ctx, order: Row, accountId: string) {
  const lines = await ours(ctx, 'sale.OrderLine', { orderId: order.id })
  const billed = await invoiceLinesOf(
    ctx,
    lines.map((line) => String(line.id)),
  )
  const invoices = (
    await oursIn(
      ctx,
      'account.Move',
      'id',
      billed.map((line) => line.moveId),
    )
  )
    .filter(
      (move) =>
        move.state === 'posted' &&
        move.moveType === 'out_invoice' &&
        !move.reversedById &&
        move.partnerId === order.partnerId &&
        move.currency === order.currency,
    )
    .sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)))
  const counterparts = await oursIn(
    ctx,
    'account.MoveLine',
    'id',
    invoices.map((move) => `${String(move.id)}:counterpart`),
  )
  const byMove = new Map(counterparts.map((line) => [line.moveId, line]))
  return invoices.flatMap((move) => {
    const line = byMove.get(move.id)
    return line?.accountId === accountId && compareDecimals(line.amountResidual, '0') > 0 ? [line] : []
  })
}

async function validateProofAttachment(tx: Ctx, order: Row, paymentId: unknown, proofAttachmentId: string) {
  const [file] = await ours(tx, 'storage.Attachment', { id: proofAttachmentId })
  if (
    !file ||
    file.public === true ||
    file.kind !== 'stored' ||
    file.resModel !== 'sale.Order' ||
    String(file.resId ?? '') !== String(order.id) ||
    !tx.actor ||
    String(file.createdBy ?? '') !== String(tx.actor) ||
    !PROOF_MIME_TYPES.has(String(file.mimetype)) ||
    !Number.isSafeInteger(Number(file.size)) ||
    Number(file.size) <= 0 ||
    Number(file.size) > MAX_PROOF_BYTES
  )
    return false
  const used = await ours(tx, 'sale.OrderPayment', { proofAttachmentId })
  return !used.some((row) => row.id !== paymentId)
}

export async function recordOrderPaymentHandler(ctx: Ctx, args: Row) {
  return paymentCommand(ctx, async (tx) => {
    const order = await paymentOrder(tx, args.orderId)
    if (!order) return paymentError('orderId', 'order')
    const { scale, currency } = await ledgerOf(tx)
    const rawKind = args.kind == null || args.kind === '' ? 'auto' : String(args.kind)
    if (rawKind !== 'auto' && rawKind !== 'deposit' && rawKind !== 'invoice')
      return paymentError('kind', 'kind')
    if (order.currency !== currency) return paymentError('amount', 'currency')
    const basis = args.basis == null || args.basis === '' ? 'amount' : String(args.basis)
    const [existing] = await ours(tx, 'sale.OrderPayment', { id: args.id })
    const date = await collectionDay(tx, args.date || existing?.date)
    const reference = paymentText(args.reference)
    const proofAttachmentId = paymentText(args.proofAttachmentId)
    const note = paymentText(args.note)
    const total = moneyMinor(order.amountTotal, scale)
    const hash = requestHash(
      order.id,
      tx.actor,
      rawKind,
      basis,
      args.value,
      args.method,
      date,
      reference,
      // Only a proof changes the shape, so receipts recorded before the field still retry.
      ...(proofAttachmentId ? [proofAttachmentId] : []),
      note,
    )
    if (existing)
      return existing.requestHash === hash ? { ok: true, id: existing.id } : paymentError('id', 'reused')
    if (!['sent', 'sale'].includes(String(order.state)) || (rawKind === 'invoice' && order.state !== 'sale'))
      return paymentError('kind', 'state')
    if (basis !== 'amount' && basis !== 'percent') return paymentError('basis', 'basis')
    let amount: bigint
    try {
      if (
        basis === 'percent' &&
        (compareDecimals(args.value, '0') <= 0 || compareDecimals(args.value, '100') > 0)
      )
        return paymentError('value', 'percent')
      amount = basis === 'percent' ? percentOfMinor(total, args.value) : moneyMinor(args.value, scale)
    } catch {
      return paymentError('value', 'amount')
    }
    if (amount <= 0n) return paymentError('value', 'amount')
    if (args.method === 'transfer' && !reference && !proofAttachmentId)
      return paymentError('reference', 'transferProof')
    if (proofAttachmentId && !(await validateProofAttachment(tx, order, args.id, proofAttachmentId)))
      return paymentError('proofAttachmentId', 'proof')
    const target = await resolvePaymentMethod(tx, args.method)
    if (!target.ok) return invalidMethod(target.reason)
    const totals = await collectionTotals(tx, order)
    const remaining = moneyMinor(totals.remaining, scale)
    if (amount > remaining)
      return {
        ok: false,
        remaining: minorText(remaining, scale),
        errors: [
          {
            field: 'value',
            messageKey: 'sale.error.orderPayment.exceeds',
            params: { remaining: minorText(remaining, scale), currency },
          },
        ],
      }
    const invoices =
      rawKind === 'invoice' || (rawKind === 'auto' && order.state === 'sale')
        ? await openInvoices(tx, order, target.receivableAccountId)
        : []
    if (
      rawKind === 'invoice' &&
      amount > invoices.reduce((sum, line) => sum + moneyMinor(line.amountResidual, scale), 0n)
    )
      return paymentError('value', 'invoiceBalance')
    const row = {
      id: args.id,
      orderId: order.id,
      kind: rawKind === 'invoice' ? 'invoice' : 'deposit',
      state: 'recorded',
      method: args.method,
      amount: minorText(amount, scale),
      currency,
      date,
      reference: reference || null,
      proofAttachmentId: proofAttachmentId || null,
      note: note || null,
      actorId: tx.actor,
      requestHash: hash,
      createdAt: now(),
    }
    const posted = await postPayment(tx, order, row, target)
    if (posted.ok !== true) throw new AccountingCommandRefused(remapAmount(posted))
    await linkReceipt(tx, order, posted.id)
    let left = amount
    let applied = 0n
    for (const line of invoices) {
      if (left === 0n) break
      const result: Row = await applyDepositHandler(tx, {
        orderId: order.id,
        paymentId: posted.id,
        invoiceId: line.moveId,
      })
      if (result.ok !== true) throw new AccountingCommandRefused(result)
      const taken = moneyMinor(result.amount, scale)
      applied += taken
      left -= taken
    }
    const storedKind = rawKind === 'auto' ? (applied > 0n ? 'invoice' : 'deposit') : rawKind
    await tx.db.insert('sale.OrderPayment', { ...row, kind: storedKind, paymentId: posted.id })
    return {
      ok: true,
      id: row.id,
      applied: minorText(applied, scale),
      unapplied: minorText(left, scale),
    }
  })
}

const invalidMethod = (reason: string) => ({
  ok: false,
  errors: [{ field: 'method', messageKey: `sale.error.paymentMethod.${reason}` }],
})

const remapAmount = (result: Row) => ({
  ...result,
  errors: Array.isArray(result.errors)
    ? result.errors.map((error: Row) => ({
        ...error,
        field: error.field === 'amount' ? 'value' : error.field,
      }))
    : result.errors,
})
