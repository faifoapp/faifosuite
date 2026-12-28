import type { Ctx, Row } from '@faifoapp/ketjs'
import { ledgerOf } from '../../account/ledger.ts'
import { minorText, moneyMinor } from '../../account/money.ts'
import { ours } from '../shared/scope.ts'
import { capParcelCod, collectionTotals } from './collections.ts'
import { settleOrderCollections } from './invoices.ts'
import { collectionCommand, refuseCollection as fail } from './ledger.ts'

/**
 * Money a customer paid for an order that was cancelled and kept for their next one. No entry is
 * posted: the receipt already credits the customer's account, so it only changes which order it pays.
 */
export async function keptCredit(ctx: Ctx, partnerId: unknown, exceptOrderId?: unknown) {
  const { scale, currency } = await ledgerOf(ctx)
  const receipts: { linkId: unknown; orderId: unknown; amount: bigint }[] = []
  for (const order of await ours(ctx, 'sale.Order', { partnerId, state: 'cancel' })) {
    if (order.id === exceptOrderId || order.currency !== currency) continue
    for (const link of await ours(ctx, 'sale.OrderDeposit', { orderId: order.id })) {
      const [payment] = await ours(ctx, 'account.Payment', { id: link.paymentId })
      if (!payment || payment.state === 'reversed' || payment.paymentType !== 'inbound') continue
      const refunds = (await ours(ctx, 'sale.OrderPayment', { sourceId: payment.id })).filter(
        (refund) => refund.state !== 'cancelled',
      )
      // A refund still waiting for approval holds the whole receipt where it is.
      if (refunds.some((refund) => !refund.paymentId)) continue
      const amount = refunds.reduce(
        (left, refund) => left + moneyMinor(refund.amount, scale),
        moneyMinor(payment.amount, scale),
      )
      if (amount > 0n) receipts.push({ linkId: link.id, orderId: order.id, amount })
    }
  }
  return {
    receipts,
    total: minorText(
      receipts.reduce((sum, receipt) => sum + receipt.amount, 0n),
      scale,
    ),
  }
}

export async function applyOrderCreditHandler(ctx: Ctx, args: Row) {
  return collectionCommand(ctx, async (tx) => {
    const [order] = await ours(tx, 'sale.Order', { id: args.orderId })
    if (!order || order.state !== 'sale' || (order.orderAuthority && order.orderAuthority !== 'local'))
      fail('orderId', 'order')
    const { scale } = await ledgerOf(tx)
    const credit = await keptCredit(tx, order!.partnerId, order!.id)
    // Whole receipts, until the order is covered: what is left over shows as money to give back.
    for (const receipt of credit.receipts) {
      if (moneyMinor((await collectionTotals(tx, order!)).remaining, scale) <= 0n) break
      await tx.db.update('sale.OrderDeposit', { id: receipt.linkId }, { orderId: order!.id })
    }
    await capParcelCod(tx, order!)
    await settleOrderCollections(tx, order!.id)
    return { ok: true, id: order!.id, totals: await collectionTotals(tx, order!) }
  })
}
