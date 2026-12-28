/**
 * Goods bought by weight arrive a few percent off the order. A company may let a supplier receipt exceed
 * what was ordered: up to its tolerance on its own, beyond it once somebody allowed accepts it with a
 * reason. A company with no tolerance set keeps refusing any excess.
 */
import { defineFn, type Ctx, type FnSpec, type Row } from '@faifoapp/ketjs'
import { ours } from './scope.ts'

export const OVER_RECEIPT_READS = ['read:stock.ReceiptPolicy', 'read:stock.OverReceiptAcceptance'] as const

const REASON_LIMIT = 500
const EPSILON = 0.000001

const refuse = (field: string, code: string) => ({
  ok: false,
  errors: [{ field, code: `stock.error.${code}` }],
})

/** The percentage over the ordered quantity the company takes, or null when it takes none. */
export async function receiptTolerance(ctx: Ctx): Promise<number | null> {
  const value = (await ours(ctx, 'stock.ReceiptPolicy', {}))[0]?.overReceiptPercent
  return value == null || value === '' ? null : Number(value)
}

const isSupplierReceipt = async (ctx: Ctx, type: Row | undefined, move: Row) =>
  type?.code === 'incoming' &&
  (await ours(ctx, 'stock.Location', { id: move.locationId }))[0]?.usage === 'supplier'

/** The tolerance that applies to a move: only goods coming from a supplier have one. */
export const moveTolerance = async (ctx: Ctx, type: Row | undefined, move: Row): Promise<number | null> =>
  (await isSupplierReceipt(ctx, type, move)) ? receiptTolerance(ctx) : null

const beyond = (move: Row, done: number, percent: number) =>
  done > Number(move.productUomQty) * (1 + percent / 100) + EPSILON

const acceptanceOf = async (ctx: Ctx, pickingId: unknown) =>
  (await ours(ctx, 'stock.OverReceiptAcceptance', { pickingId }))[0]

const covered = (acceptance: Row | undefined, move: Row, done: number) =>
  done <=
  Number((acceptance?.quantities as Record<string, unknown> | undefined)?.[String(move.id)] ?? 0) + EPSILON

/** Why `done` of a move, more than it asks for, cannot be received; null when it can. */
export async function overReceiptRefusal(
  ctx: Ctx,
  { picking, type, move, done }: { picking: Row; type: Row | undefined; move: Row; done: number },
): Promise<string | null> {
  const percent = await moveTolerance(ctx, type, move)
  if (percent === null) return 'stock.error.doneOverDemand'
  if (!beyond(move, done, percent)) return null
  return covered(await acceptanceOf(ctx, picking.id), move, done) ? null : 'stock.error.overReceiptLimit'
}

/** What each move of a receipt has on its lines beyond the tolerance. */
async function excess(ctx: Ctx, picking: Row, type: Row | undefined) {
  const found: Array<{ move: Row; done: number }> = []
  for (const move of await ours(ctx, 'stock.Move', { pickingId: picking.id })) {
    if (move.state === 'cancel') continue
    const percent = await moveTolerance(ctx, type, move)
    if (percent === null) continue
    const done = (await ours(ctx, 'stock.MoveLine', { moveId: move.id })).reduce(
      (sum, line) => sum + Number(line.quantity),
      0,
    )
    if (beyond(move, done, percent)) found.push({ move, done })
  }
  return found
}

/** What a receipt's page says about over-receipt; null when it has nothing to say. */
export async function overReceiptView(ctx: Ctx, picking: Row, type: Row | undefined) {
  if (type?.code !== 'incoming') return null
  const acceptance = await acceptanceOf(ctx, picking.id)
  const open = !['done', 'cancel'].includes(String(picking.state))
  const percent = await receiptTolerance(ctx)
  const needed =
    open &&
    percent !== null &&
    (await excess(ctx, picking, type)).some(({ move, done }) => !covered(acceptance, move, done))
  if (!needed && !acceptance) return null
  return {
    percent,
    needed,
    reason: acceptance ? String(acceptance.reason) : null,
    acceptedAt: acceptance ? String(acceptance.acceptedAt) : null,
  }
}

/** Accepts what a receipt's lines hold beyond the tolerance; more than that needs accepting again. */
export async function acceptOverReceiptHandler(ctx: Ctx, args: Row) {
  const reason = String(args.reason ?? '').trim()
  if (!reason) return refuse('reason', 'overReceiptReason')
  if (reason.length > REASON_LIMIT) return refuse('reason', 'overReceiptReasonLength')
  return ctx.tx(async (tx) => {
    const picking = (await ours(tx, 'stock.Picking', { id: args.id }))[0]
    if (!picking || ['done', 'cancel'].includes(String(picking.state)))
      return refuse('id', 'overReceiptNotOpen')
    const type = (await ours(tx, 'stock.PickingType', { id: picking.pickingTypeId }))[0]
    const found = await excess(tx, picking, type)
    if (!found.length) return refuse('id', 'overReceiptNotOpen')
    const values = {
      reason,
      quantities: Object.fromEntries(found.map(({ move, done }) => [String(move.id), done])),
      acceptedBy: tx.actor ?? null,
      acceptedAt: new Date().toISOString(),
    }
    const inserted = await tx.db.insertIfAbsent('stock.OverReceiptAcceptance', {
      id: String(picking.id),
      pickingId: picking.id,
      ...values,
    })
    if (!('dryRun' in inserted) && !inserted.inserted)
      await tx.db.update('stock.OverReceiptAcceptance', { id: String(picking.id) }, values)
    return { ok: true, id: String(picking.id) }
  })
}

export const overReceiptFunctions: Record<string, FnSpec> = {
  acceptOverReceipt: defineFn({
    input: { id: 'id', reason: 'text' },
    output: { ok: 'bool', id: 'id?', errors: 'json?' },
    effects: [
      'read:stock.Picking',
      'read:stock.PickingType',
      'read:stock.Move',
      'read:stock.MoveLine',
      'read:stock.Location',
      ...OVER_RECEIPT_READS,
      'write:stock.OverReceiptAcceptance',
    ],
    idempotent: true,
    handler: acceptOverReceiptHandler,
  }),
}
