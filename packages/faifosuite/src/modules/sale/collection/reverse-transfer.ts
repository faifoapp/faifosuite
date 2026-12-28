import type { Ctx, Row } from '@faifoapp/ketjs'
import { ledgerOf } from '../../account/ledger.ts'
import { moneyMinor } from '../../account/money.ts'
import { companyCivilDate } from '../../company/civil-date.ts'
import { recordOrderEvent } from '../order/order-events.ts'
import { ours } from '../shared/scope.ts'
import { resizeCollectionCod } from './collections.ts'
import { collectionCommand, refuseCollection as fail, reverseCollectionEntry } from './ledger.ts'

/**
 * A transfer was confirmed by mistake. The receipt `confirmOrderTransfer` posted is reversed by its
 * opposite entry, the order owes the money again and an open parcel asks for it again at the door.
 * Money that already moved on (refunded, matched to a statement, carried to another order) stays.
 */
export async function reverseOrderTransferHandler(ctx: Ctx, args: Row) {
  return collectionCommand(ctx, async (tx) => {
    const row = (await ours(tx, 'sale.Collection', { id: args.id }))[0]
    if (!row || row.method !== 'bank' || !row.paymentId || !row.moveId || row.custodianId)
      fail('id', 'missing')
    if (row!.state === 'reversed') return { ok: true, id: row!.id, duplicate: true }
    const reason = String(args.reason ?? '').trim()
    if (!reason) fail('reason', 'reason')
    const { scale } = await ledgerOf(tx)
    if (row!.state !== 'received' || moneyMinor(row!.handedAmount, scale) !== 0n) fail('id', 'settled')
    const order = (await ours(tx, 'sale.Order', { id: row!.orderId }))[0]
    if (!order || !['sent', 'sale'].includes(String(order.state))) fail('orderId', 'order')
    const matched = (await ours(tx, 'sale.CollectionBankMatch', { collectionId: row!.id })).some(
      (match) => match.state !== 'reversed',
    )
    if (matched) fail('id', 'settled')
    const refunds = await ours(tx, 'sale.OrderPayment', { sourceId: row!.paymentId })
    if (refunds.some((refund) => refund.state !== 'cancelled')) fail('id', 'refunded')
    const moved = (await ours(tx, 'sale.OrderDeposit', { paymentId: row!.paymentId })).some(
      (link) => link.orderId !== row!.orderId,
    )
    if (moved) fail('id', 'moved')
    // A parcel that already left the books with less COD cannot ask for this money again.
    if (row!.bankShipmentId && moneyMinor(row!.codReduction, scale) > 0n) {
      const parcel = (await ours(tx, 'stock.Shipment', { id: row!.bankShipmentId }))[0]
      if (parcel && ['delivered', 'returned'].includes(String(parcel.state))) fail('id', 'parcelClosed')
    }
    const codReduction = await resizeCollectionCod(tx, row!, 0n)
    await reverseCollectionEntry(
      tx,
      row!.moveId,
      `${String(row!.id)}:reverse`,
      await companyCivilDate(tx),
      reason,
    )
    await tx.db.update('account.Payment', { id: row!.paymentId }, { state: 'reversed' })
    await tx.db.update(
      'sale.Collection',
      { id: row!.id },
      { state: 'reversed', codReduction, reason, revision: Number(row!.revision) + 1 },
    )
    await recordOrderEvent(tx, row!.orderId, { action: 'cancelPayment', relatedId: row!.id, reason })
    return { ok: true, id: row!.id }
  })
}
