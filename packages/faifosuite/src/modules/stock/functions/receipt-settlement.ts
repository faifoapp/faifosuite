import type { Ctx, Row } from '@faifoapp/ketjs'
import { minorText } from '../../account/money.ts'
import { InventoryRefused } from '../inventory-validation.ts'
import { ours } from '../scope.ts'
import {
  moneyMinor,
  postStockEntry,
  scaleFor,
  share,
  stockJournalSetting,
  units,
  unitsText,
  VALUATION_EFFECTS,
  type StockPosting,
} from '../valuation.ts'
import { leftOfMoves } from './landed-costs.ts'

export const RECEIPT_SETTLEMENT_EFFECTS = [
  ...VALUATION_EFFECTS,
  'read:stock.Move',
  'read:stock.Revaluation',
  'write:stock.Revaluation',
]

/** Adjustments made here carry this in their id, so that what a receipt was valued at stays readable. */
const SETTLED = 'receipt-settlement:'

const refuse = (key: string) =>
  new InventoryRefused({ ok: false, errors: [{ field: 'id', messageKey: `stock.error.${key}` }] })

export type ReceiptValue = {
  /** Six-decimal stock units brought in, and what they were valued at when they came. */
  units: bigint
  value: bigint
  /** The account the receipt was posted against and a bill clears; null when the ledger never saw it. */
  clearingAccountId: string | null
}

/**
 * What a received line was valued at before its bill: its receipt layers and any price correction a person
 * posted against the vendor. Landed costs and earlier settlements are not part of the vendor's price.
 * Null when the line brought no valued stock, as a service or an untracked product.
 */
export async function receiptValue(ctx: Ctx, move: Row): Promise<ReceiptValue | null> {
  const scale = await scaleFor(ctx)
  const layers = (
    await ours(ctx, 'stock.ValuationLayer', { productId: move.productId, moveId: move.id })
  ).filter((layer) => layer.kind === 'receipt')
  if (!layers.length) return null
  const corrected = (
    await ours(ctx, 'stock.Revaluation', { pickingId: move.pickingId, moveId: move.id })
  ).filter((row) => row.account === 'supplier' && !String(row.id).startsWith(SETTLED))
  const setting = await stockJournalSetting(ctx)
  // A receipt without value posts nothing, yet its bill still clears the account it would have used.
  const posted = layers.every((layer) => layer.accountMoveId || moneyMinor(layer.value, scale) === 0n)
  return {
    units: layers.reduce((sum, layer) => sum + units(layer.quantity), 0n),
    value:
      layers.reduce((sum, layer) => sum + moneyMinor(layer.value, scale), 0n) +
      corrected.reduce((sum, row) => sum + moneyMinor(row.amount, scale), 0n),
    clearingAccountId:
      setting && posted && setting.supplierAccountId ? String(setting.supplierAccountId) : null,
  }
}

export type ReceiptSettlement = {
  /** Unique within the settlement, and the same when it is retried. */
  key: string
  moveId: unknown
  /** What the vendor's bill adds to (or takes off) the value the goods came in at, in minor units. */
  difference: bigint
  name: string
}

/**
 * Brings received goods to the price their bill settled on. What is still held changes the stock value and
 * the average cost; what has gone on since changes the cost of sales. The clearing account takes the other
 * side, so a receipt and its bill leave nothing on it. The caller owns the transaction.
 */
export async function settleReceipts(
  tx: Ctx,
  input: { id: string; ref: string; reason: string; partnerId: unknown; entries: ReceiptSettlement[] },
): Promise<void> {
  const entries = input.entries.filter((entry) => entry.difference !== 0n)
  if (!entries.length) return
  const scale = await scaleFor(tx)
  const setting = await stockJournalSetting(tx)
  const date = new Date().toISOString()
  const accountMoveId = `${SETTLED}${input.id}`
  const postings: StockPosting[] = []
  for (const entry of entries) {
    const move = (await ours(tx, 'stock.Move', { id: entry.moveId }))[0]
    const received = move && (await receiptValue(tx, move))
    if (!received || received.units <= 0n) continue
    const held = (await ours(tx, 'stock.ProductValuation', { productId: move.productId }))[0]
    const heldUnits = held ? units(held.quantity) : 0n
    const heldValue = held ? moneyMinor(held.value, scale) : 0n
    const left = (await leftOfMoves(tx, move.productId)).get(String(move.id)) ?? 0n
    const counted = left > received.units ? received.units : left
    let stock = heldUnits > 0n ? share(entry.difference, counted, received.units) : 0n
    // The value held never falls below nought; what it cannot give back lowers the cost of sales.
    if (heldValue + stock < 0n) stock = -heldValue
    const cogs = entry.difference - stock
    const ledger = received.clearingAccountId !== null
    if (ledger && (!setting?.valuationAccountId || (cogs !== 0n && !setting.cogsAccountId)))
      throw refuse('valuationAccountMissing')
    if (stock !== 0n && held) {
      const nextValue = heldValue + stock
      const changed = await tx.db.compareAndSet(
        'stock.ProductValuation',
        { id: held.id },
        { revision: held.revision },
        { value: minorText(nextValue, scale), revision: Number(held.revision ?? 0) + 1 },
      )
      if (!('dryRun' in changed) && !changed.matched) throw refuse('valuationChanged')
      const average = minorText(share(nextValue, 1_000_000n, heldUnits), scale)
      const cost = (await ours(tx, 'product.Cost', { productId: move.productId }))[0]
      if (cost) await tx.db.update('product.Cost', { id: cost.id }, { standardPrice: average })
      else
        await tx.db.insert('product.Cost', {
          id: `${String(tx.scope.company)}:${String(move.productId)}`,
          productId: move.productId,
          standardPrice: average,
        })
      // No picking on the layer, as any adjustment: the receipt keeps what its goods came at.
      await tx.db.insert('stock.ValuationLayer', {
        id: `${accountMoveId}:${entry.key}`,
        productId: move.productId,
        pickingId: null,
        moveId: move.id,
        moveLineId: null,
        kind: 'revaluation',
        quantity: unitsText(0n),
        value: minorText(stock, scale),
        unitCost: null,
        accountMoveId: ledger ? accountMoveId : null,
        date,
      })
    }
    await tx.db.insert('stock.Revaluation', {
      id: `${accountMoveId}:${entry.key}`,
      pickingId: move.pickingId,
      moveId: move.id,
      productId: move.productId,
      amount: minorText(entry.difference, scale),
      account: 'supplier',
      reason: input.reason.slice(0, 500),
      date,
      createdBy: tx.actor ?? null,
      accountMoveId: ledger ? accountMoveId : null,
    })
    if (!ledger) continue
    for (const [part, amount, account] of [
      ['stock', stock, setting!.valuationAccountId],
      ['cogs', cogs, setting!.cogsAccountId],
    ] as const)
      if (amount !== 0n)
        postings.push({
          key: `${entry.key}:${part}`,
          name: entry.name,
          productId: move.productId,
          productUomId: move.productUomId ?? null,
          quantity: unitsText(0n),
          priceUnit: null,
          amount: amount < 0n ? -amount : amount,
          debitAccount: amount > 0n ? String(account) : received.clearingAccountId!,
          creditAccount: amount > 0n ? received.clearingAccountId! : String(account),
        })
  }
  if (postings.length)
    await postStockEntry(
      tx,
      { id: accountMoveId, ref: input.ref, date, partnerId: input.partnerId },
      postings,
      scale,
    )
}
