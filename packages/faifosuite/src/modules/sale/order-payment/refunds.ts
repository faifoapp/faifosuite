import type { Ctx, Row } from '@faifoapp/ketjs'
import { reconcileFunction } from '../../account/functions/payments.ts'
import { ledgerOf } from '../../account/ledger.ts'
import { AccountingCommandRefused } from '../../account/transaction-stages.ts'
import { companyCivilDate } from '../../company/civil-date.ts'
import { minorText, moneyMinor } from '../../account/money.ts'
import { now } from '../functions/shared.ts'
import { resolvePaymentMethod } from '../payment-method/methods.ts'
import { ours } from '../shared/scope.ts'
import {
  paymentCommand,
  paymentError,
  paymentOrder,
  paymentText,
  postPayment,
  requestHash,
} from './shared.ts'

export const ALLOWED_REFUND_METHODS = new Set(['cash', 'transfer', 'card'])

/** The collection a receipt came through: its own receipt, or a bank statement match of a declaration. */
async function collectionOfReceipt(ctx: Ctx, payment: Row) {
  const [direct] = await ours(ctx, 'sale.Collection', { paymentId: payment.id })
  if (direct) return direct
  const [match] = await ours(ctx, 'sale.CollectionBankMatch', { moveId: payment.moveId })
  if (!match || match.state === 'reversed') return undefined
  return (await ours(ctx, 'sale.Collection', { id: match.collectionId }))[0]
}

export async function refundableSource(ctx: Ctx, orderId: unknown, paymentId: unknown) {
  const [link] = await ours(ctx, 'sale.OrderDeposit', { orderId, paymentId })
  if (!link) return undefined
  const [payment] = await ours(ctx, 'account.Payment', { id: link.paymentId })
  if (payment?.paymentType !== 'inbound' || payment.state === 'reversed') return undefined
  const [receipt] = await ours(ctx, 'sale.OrderPayment', { orderId, paymentId })
  const [move] = await ours(ctx, 'account.Move', { id: payment.moveId })
  if (move?.state !== 'posted' || move.reversedById) return undefined
  // Money received through a collection (chat, counter, driver) is the customer's like any receipt.
  const collection = await collectionOfReceipt(ctx, payment)
  if (collection && ['withdrawn', 'rejected', 'reversed'].includes(String(collection.state))) return undefined
  if (
    receipt
      ? !['recorded', 'reconciled'].includes(String(receipt.state))
      : move.collectionOwned && !collection
  )
    return undefined
  return { payment, receipt, collection, link }
}

/** How the money of a source came in, in the refund's words. */
export const sourceMethod = (source: { receipt?: Row; collection?: Row }) =>
  source.receipt?.method ??
  (source.collection ? (source.collection.method === 'bank' ? 'transfer' : 'cash') : undefined)

/** Chronological tie-breaker for ordering sources oldest-to-newest (newest refunded first). */
export const sourceOrderKey = (source: { payment: Row; receipt?: Row; collection?: Row; link?: Row }) => ({
  date: String(source.receipt?.date ?? source.payment.date ?? '').slice(0, 10),
  createdAt: String(
    source.receipt?.createdAt ??
      source.collection?.createdAt ??
      source.link?.createdAt ??
      source.payment.date ??
      '',
  ),
  id: String(source.payment.id),
})

export const compareSourceOrder = (
  a: { date: string; createdAt: string; id: string },
  b: { date: string; createdAt: string; id: string },
) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id)

/**
 * Where a refund leaves from. A collection goes back the way the shop keeps that money: cash out of the
 * branch fund that holds it, a transfer out of the account it was paid into. Anything else follows the
 * company's payment method.
 */
async function refundTarget(ctx: Ctx, method: unknown, source: { collection?: Row }) {
  const collection = source.collection
  if (collection && method === 'cash') {
    const [fund] = await ours(ctx, 'sale.BranchFund', { id: collection.fundId })
    if (fund) return { ok: true as const, journalId: String(fund.journalId) }
  }
  if (collection?.bankAccountId && method === 'transfer') {
    const [bank] = await ours(ctx, 'account.BankAccount', { id: collection.bankAccountId })
    if (bank && bank.active !== false) return { ok: true as const, journalId: String(bank.journalId) }
  }
  return resolvePaymentMethod(ctx, method)
}

export async function availableRefund(ctx: Ctx, source: Row, scale: number, except?: unknown) {
  const refunds = await ours(ctx, 'sale.OrderPayment', { sourceId: source.id })
  return refunds.reduce(
    (left, row) =>
      row.state === 'cancelled' || row.id === except ? left : left + moneyMinor(row.amount, scale),
    moneyMinor(source.amount, scale),
  )
}

export async function requestOrderRefundHandler(ctx: Ctx, args: Row) {
  return paymentCommand(ctx, async (tx) => {
    const order = await paymentOrder(tx, args.orderId)
    if (args.sourceIds != null) return requestMultiRefund(tx, order, args)
    return requestRefund(tx, order, args)
  })
}

async function requestMultiRefund(tx: Ctx, order: Row | undefined, args: Row) {
  if (!order) return paymentError('orderId', 'order')
  const { currency, scale } = await ledgerOf(tx)
  if (order.currency !== currency) return paymentError('amount', 'currency')
  if (!Array.isArray(args.sourceIds)) return paymentError('sourceIds', 'source')
  const uniqueIds = [...new Set(args.sourceIds.map((id) => paymentText(id)).filter(Boolean))]
  if (!uniqueIds.length) return paymentError('sourceIds', 'source')
  const note = paymentText(args.reason)
  const requestedMethod = paymentText(args.method)
  const useOriginalMethods = args.useOriginalMethods === true
  const rawAmount = args.amount
  const sortedIds = [...uniqueIds].sort()
  const batchHash = requestHash(
    'multi',
    order.id,
    tx.actor,
    sortedIds,
    rawAmount,
    requestedMethod,
    useOriginalMethods,
    note,
  )
  const [direct] = await ours(tx, 'sale.OrderPayment', { id: args.id })
  if (direct && direct.orderId !== order.id) return paymentError('id', 'reused')
  const prefix = `${String(args.id)}:`
  const orderRows = await ours(tx, 'sale.OrderPayment', { orderId: order.id })
  const existing = orderRows.filter((row) => row.id === args.id || String(row.id).startsWith(prefix))
  if (existing.length > 0) {
    if (existing.every((row) => row.requestHash === batchHash))
      return {
        ok: true,
        id: String(existing[0]!.id),
        ids: existing.map((row) => String(row.id)),
      }
    return paymentError('id', 'reused')
  }
  let amount: bigint
  try {
    amount = moneyMinor(rawAmount, scale)
  } catch {
    return paymentError('amount', 'amount')
  }
  if (amount <= 0n) return paymentError('amount', 'amount')
  if (!note) return paymentError('reason', 'reason')

  const resolved: Array<{
    id: string
    source: NonNullable<Awaited<ReturnType<typeof refundableSource>>>
    available: bigint
    orderKey: ReturnType<typeof sourceOrderKey>
  }> = []
  for (const sid of uniqueIds) {
    const source = await refundableSource(tx, order.id, sid)
    if (!source || source.payment.currency !== currency) return paymentError('sourceIds', 'source')
    const available = await availableRefund(tx, source.payment, scale)
    if (available <= 0n) return paymentError('sourceIds', 'source')
    resolved.push({ id: sid, source, available, orderKey: sourceOrderKey(source) })
  }
  resolved.sort((a, b) => compareSourceOrder(a.orderKey, b.orderKey))

  const totalAvailable = resolved.reduce((sum, item) => sum + item.available, 0n)
  if (amount > totalAvailable) return paymentError('amount', 'refundLimit')

  if (useOriginalMethods) {
    for (const item of resolved) {
      const own = String(sourceMethod(item.source) ?? '')
      if (!ALLOWED_REFUND_METHODS.has(own)) return paymentError('method', 'refundMethod')
    }
  }

  // Partial refunds deduct from the newest receipts first.
  let left = amount
  const allocations: Array<{
    item: (typeof resolved)[number]
    amount: bigint
    method: string
    rowId: string
  }> = []
  for (const item of [...resolved].reverse()) {
    if (left <= 0n) break
    const take = item.available < left ? item.available : left
    if (take <= 0n) continue
    allocations.push({
      item,
      amount: take,
      method: '',
      rowId: `${String(args.id)}:${item.id}`,
    })
    left -= take
  }

  for (const alloc of allocations) {
    const own = String(sourceMethod(alloc.item.source) ?? '')
    const method = useOriginalMethods ? own : requestedMethod || (allocations.length === 1 ? own : '')
    if (!ALLOWED_REFUND_METHODS.has(method)) return paymentError('method', 'refundMethod')
    const target = await refundTarget(tx, method, alloc.item.source)
    if (!target.ok)
      return {
        ok: false,
        errors: [{ field: 'method', messageKey: `sale.error.paymentMethod.${target.reason}` }],
      }
    const [collision] = await ours(tx, 'sale.OrderPayment', { id: alloc.rowId })
    if (collision) return paymentError('id', 'reused')
    alloc.method = method
  }

  const date = await companyCivilDate(tx)
  const createdAt = now()
  for (const alloc of allocations) {
    await tx.db.insert('sale.OrderPayment', {
      id: alloc.rowId,
      orderId: order.id,
      kind: 'refund',
      state: 'requested',
      approval: 'pending',
      sourceId: alloc.item.source.payment.id,
      method: alloc.method,
      amount: minorText(-alloc.amount, scale),
      currency,
      date,
      reference: alloc.item.source.receipt?.reference ?? alloc.item.source.collection?.reference ?? null,
      note,
      actorId: tx.actor,
      requestHash: batchHash,
      createdAt,
    })
  }
  return {
    ok: true,
    id: allocations[0]!.rowId,
    ids: allocations.map((alloc) => alloc.rowId),
  }
}

/**
 * Records that money should go back; nothing moves until somebody else approves it. A caller that has
 * already checked its own right to the order (a chat order's cancellation) passes the order itself.
 */
export async function requestRefund(tx: Ctx, order: Row | undefined, args: Row) {
  if (!order) return paymentError('orderId', 'order')
  const { currency, scale } = await ledgerOf(tx)
  if (order.currency !== currency) return paymentError('amount', 'currency')
  const source = await refundableSource(tx, order.id, args.sourceId)
  if (!source || source.payment.currency !== currency) return paymentError('sourceId', 'source')
  const method = paymentText(args.method) || String(sourceMethod(source) ?? '')
  const note = paymentText(args.reason)
  const rawAmount = args.amount
  const hash = requestHash(order.id, tx.actor, source.payment.id, rawAmount, method, note)
  const [existing] = await ours(tx, 'sale.OrderPayment', { id: args.id })
  if (existing)
    return existing.requestHash === hash ? { ok: true, id: existing.id } : paymentError('id', 'reused')
  let amount: bigint
  try {
    amount = moneyMinor(rawAmount, scale)
  } catch {
    return paymentError('amount', 'amount')
  }
  if (amount <= 0n) return paymentError('amount', 'amount')
  if (amount > (await availableRefund(tx, source.payment, scale)))
    return paymentError('amount', 'refundLimit')
  if (!note) return paymentError('reason', 'reason')
  if (!ALLOWED_REFUND_METHODS.has(method)) return paymentError('method', 'refundMethod')
  const target = await refundTarget(tx, method, source)
  if (!target.ok)
    return {
      ok: false,
      errors: [{ field: 'method', messageKey: `sale.error.paymentMethod.${target.reason}` }],
    }
  await tx.db.insert('sale.OrderPayment', {
    id: args.id,
    orderId: order.id,
    kind: 'refund',
    state: 'requested',
    approval: 'pending',
    sourceId: source.payment.id,
    method,
    amount: minorText(-amount, scale),
    currency,
    date: await companyCivilDate(tx),
    reference: source.receipt?.reference ?? source.collection?.reference ?? null,
    note,
    actorId: tx.actor,
    requestHash: hash,
    createdAt: now(),
  })
  return { ok: true, id: args.id }
}

export async function approveOrderRefundHandler(ctx: Ctx, args: Row) {
  return paymentCommand(ctx, async (tx) => {
    const [row] = await ours(tx, 'sale.OrderPayment', { id: args.id })
    const order = row ? await paymentOrder(tx, row.orderId) : undefined
    if (!row || !order) return paymentError('id', 'missing')
    if (row.kind !== 'refund' || row.actorId === tx.actor) return paymentError('id', 'approval')
    if (row.approval === 'approved' && row.state !== 'cancelled') return { ok: true, id: row.id }
    if (row.state !== 'requested' || row.approval !== 'pending') return paymentError('id', 'transition')
    const { currency, scale } = await ledgerOf(tx)
    if (row.currency !== currency) return paymentError('amount', 'currency')
    const source = await refundableSource(tx, order.id, row.sourceId)
    if (!source || source.payment.currency !== currency) return paymentError('sourceId', 'source')
    const amount = -moneyMinor(row.amount, scale)
    if (amount > (await availableRefund(tx, source.payment, scale, row.id)))
      return paymentError('amount', 'refundLimit')
    const target = await refundTarget(tx, row.method, source)
    if (!target.ok)
      return {
        ok: false,
        errors: [{ field: 'method', messageKey: `sale.error.paymentMethod.${target.reason}` }],
      }
    const date = await companyCivilDate(tx)
    const [credit] = await ours(tx, 'account.MoveLine', {
      id: `${String(source.payment.moveId)}:counterpart`,
    })
    if (!credit || credit.accountId !== source.payment.destinationAccountId)
      return paymentError('sourceId', 'source')
    const posted = await postPayment(
      tx,
      order,
      { ...row, date },
      {
        journalId: target.journalId,
        // A later company default does not change where the original credit was booked.
        receivableAccountId: String(source.payment.destinationAccountId),
      },
      { amount: minorText(amount, scale) },
    )
    if (posted.ok !== true) throw new AccountingCommandRefused(posted)
    // Unspent deposit credit is released here. The balance of a refund on an already
    // applied receipt remains a debit on the same customer account.
    const held = moneyMinor(credit.amountResidual, scale)
    if (held > 0n) {
      const result = (await reconcileFunction.handler(tx, {
        id: `sale-payment:${String(row.id)}:refund`,
        debitMoveId: `${String(posted.moveId)}:counterpart`,
        creditMoveId: credit.id,
        amount: minorText(amount < held ? amount : held, scale),
        date: `${date}T12:00:00.000Z`,
      })) as Row
      if (result.ok !== true) throw new AccountingCommandRefused(result)
    }
    await tx.db.update(
      'sale.OrderPayment',
      { id: row.id },
      {
        paymentId: posted.id,
        state: 'recorded',
        approval: 'approved',
        date,
        decidedBy: tx.actor,
        decidedAt: now(),
      },
    )
    return { ok: true, id: row.id }
  })
}
