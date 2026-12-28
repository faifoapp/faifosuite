import type { Ctx, Row } from '@faifoapp/ketjs'
import { ledgerOf } from '../../account/ledger.ts'
import { minorText, moneyMinor } from '../../account/money.ts'
import { ours } from '../shared/scope.ts'
import {
  bankOf,
  collectionAmount,
  collectionDay,
  collectionSignature,
  collectionTotals,
  fundOf,
  receipt,
  resizeCollectionCod,
  retry,
} from './collections.ts'
import { collectionCommand, refuseCollection as fail } from './ledger.ts'

const text = (value: unknown) => String(value ?? '').trim()

/**
 * What the customer promised to transfer to this account is answered by the money that came: an
 * untouched declaration is withdrawn and gives its COD back, a partly matched one closes at what
 * the bank statement already confirmed. The confirmed transfer then takes their place.
 */
async function releaseDeclarations(tx: Ctx, args: Row) {
  const { scale } = await ledgerOf(tx)
  const declared = await ours(tx, 'sale.Collection', {
    orderId: args.orderId,
    method: 'bank',
    state: 'pending',
    bankAccountId: args.bankAccountId,
  })
  for (const row of declared) {
    const confirmed = moneyMinor(row.confirmedAmount, scale)
    const codReduction = await resizeCollectionCod(tx, row, confirmed)
    await tx.db.update(
      'sale.Collection',
      { id: row.id },
      {
        codReduction,
        reason: text(args.memo) || String(args.id),
        revision: Number(row.revision) + 1,
        ...(confirmed === 0n
          ? { state: 'withdrawn' }
          : {
              state: 'received',
              amount: row.confirmedAmount,
              declaredAmount: row.declaredAmount ?? row.amount,
            }),
      },
    )
  }
}

/**
 * A person saw the customer's transfer arrive and records what came, without a bank statement line.
 * It posts at once, so it needs its own grant-bearing command: `collectOrderPayment` with `bank`
 * stays a promise until a statement matches it.
 *
 * The debit is the bank's clearing account when that account can be reconciled, so the statement
 * line that arrives later settles it there; otherwise it is the bank's own liquidity account.
 */
export async function confirmOrderTransferHandler(ctx: Ctx, args: Row) {
  return collectionCommand(ctx, async (tx) => {
    const fund = await fundOf(tx, args.fundId)
    const duplicate = await retry(tx, 'sale.Collection', args)
    if (duplicate) return { ok: true, id: duplicate.id, duplicate: true }
    const order = (await ours(tx, 'sale.Order', { id: args.orderId }))[0]
    if (
      !order ||
      !['sent', 'sale'].includes(String(order.state)) ||
      (order.orderAuthority && order.orderAuthority !== 'local')
    )
      fail('orderId', 'order')
    const { scale, currency } = await ledgerOf(tx)
    const amount = collectionAmount(args.amount, scale)
    const date = await collectionDay(tx, args.date)
    const bank = await bankOf(tx, args.bankAccountId)
    await releaseDeclarations(tx, args)
    // Money that came is recorded whole. More than the order still needs is accepted only knowingly.
    const due = moneyMinor((await collectionTotals(tx, order!)).remaining, scale)
    if (amount > due && args.acceptExcess !== true) fail('amount', 'excess')

    const openParcels = async () =>
      (await ours(tx, 'stock.Shipment', { saleOrderId: order!.id })).filter(
        (parcel) =>
          ['draft', 'booked', 'shipping', 'failed'].includes(String(parcel.state)) &&
          moneyMinor(parcel.cod, scale) > 0n,
      )
    const parcels = await openParcels()
    const parcel = parcels.length === 1 ? parcels[0] : undefined
    if (parcel?.collectionFundId && parcel.collectionFundId !== fund.id) fail('fundId', 'shipment')

    const clearing = (await ours(tx, 'account.Account', { id: bank.clearingAccountId }))[0]
    const row: Row = {
      id: args.id,
      orderId: order!.id,
      fundId: fund.id,
      method: 'bank',
      amount: minorText(amount, scale),
      confirmedAmount: minorText(amount, scale),
      handedAmount: minorText(0n, scale),
      currency,
      state: 'received',
      custodianId: null,
      bankAccountId: bank.id,
      bankShipmentId: parcel?.id ?? null,
      codReduction: parcel ? minorText(0n, scale) : null,
      reference: text(args.reference) || null,
      proof: null,
      memo: text(args.memo) || null,
      date,
      reason: null,
      actorId: tx.actor ?? null,
      createdAt: new Date().toISOString(),
      revision: 0,
      signature: collectionSignature(args),
    }
    row.codReduction = await resizeCollectionCod(tx, row, amount)
    const { paymentId, moveId } = await receipt(
      tx,
      { ...row, journalId: bank.journalId },
      fund,
      amount,
      clearing && clearing.active !== false && clearing.reconcile === true
        ? clearing.id
        : bank.liquidityAccountId,
      null,
    )
    await tx.db.insert('sale.Collection', { ...row, paymentId, moveId })
    const totals = await collectionTotals(tx, order!)
    // Several open parcels: nobody said whose COD the money covers, so it must not be asked for twice.
    const cod = (await openParcels()).reduce((sum, open) => sum + moneyMinor(open.cod, scale), 0n)
    if (parcels.length > 1 && cod > moneyMinor(totals.remaining, scale)) fail('amount', 'shipment')
    return { ok: true, id: row.id, totals, excess: minorText(amount > due ? amount - due : 0n, scale) }
  })
}
