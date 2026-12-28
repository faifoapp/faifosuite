import type { Ctx, Row } from '@faifoapp/ketjs'
import { functions } from './index.ts'
import { mayEditBoms, rewriteBomFromOrder, saveBomFromOrder } from './production.ts'
import { COUNTED_PIECES, RECORDING_EFFECTS, REPORT_EFFECTS } from './recording.ts'
import {
  LOG_EFFECTS,
  approvedUses,
  atomically,
  bomState,
  closeRecorded,
  closeRun,
  consumptionOf,
  effectsOf,
  exact,
  invalid,
  issue,
  now,
  ours,
  productUnit,
  saveBomEffects,
  type InputRow,
  type PlannedLine,
} from './shared.ts'

/** What was really used for an order and made of it, as someone entitled to accept it accepted it. */
export type ActualUse = {
  id: string
  /** All the order made, output recorded before included. */
  quantity: string
  /** All that was used, use recorded before included; each quantity in `uomId`, else the product's unit. */
  components: Array<{ productId: string; quantity: string; uomId?: string | null; pieces?: string | null }>
  reportedBy: string | null
  /** What happens to a part not made. An order made short is refused without it. */
  rest?: 'backorder' | 'close' | null
  /** Keep this use as the product's BOM. Never done unless asked, not even for its first order. */
  saveBom?: boolean
}

/**
 * Takes an order from wherever it stands to done with exactly the use reported, as one transaction: a
 * draft is confirmed, its open operations finished, the use taken, the output booked and the order
 * closed without the backflush that fills use up to the BOM. A refusal at any step keeps nothing.
 *
 * It is not a function of the module: a deployment that composes a way to accept reports calls it from
 * a function whose own permission says who may.
 */
export const closeWithActualUse = (ctx: Ctx, use: ActualUse): Promise<Row> =>
  atomically(ctx, (tx) => settle(tx, use)) as Promise<Row>

const templateOf = async (ctx: Ctx, productId: string): Promise<Row | undefined> => {
  const product = (await ctx.db.select('product.Product', { id: productId }))[0]
  return product && (await ctx.db.select('product.Template', { id: product.templateId }))[0]
}

const unitRefused = async (ctx: Ctx, productId: string): Promise<Row> => {
  const template = await templateOf(ctx, productId)
  return {
    ok: false,
    errors: [
      {
        field: 'components',
        code: 'manufacturing.error.componentUnit',
        params: { product: String(template?.name ?? productId) },
      },
    ],
  }
}

const settle = async (ctx: Ctx, use: ActualUse): Promise<Row> => {
  const read = async () => (await ours(ctx, 'manufacturing.Production', { id: use.id }))[0]
  let row = await read()
  if (!row) return invalid(issue('id', 'manufacturing.error.missing'))
  if (!['draft', 'confirmed', 'in_progress'].includes(String(row.state)))
    return invalid(issue('state', 'manufacturing.error.state'))
  const quantity = Number(use.quantity)
  if (!(quantity > 0) || !Number.isFinite(quantity))
    return invalid(issue('quantity', 'manufacturing.error.invalid'))
  if (quantity + 1e-9 < Number(row.productQty) && !use.rest)
    return invalid(issue('rest', 'manufacturing.error.invalid'))
  // Held first, so a save of the order in flight is waited for and then refused rather than overlapped.
  const version = Number(row.version) + 1
  const held = await ctx.db.compareAndSet(
    'manufacturing.Production',
    { id: row.id },
    { version: row.version, state: row.state },
    { version },
  )
  if (!('dryRun' in held) && !held.matched) return invalid(issue('version', 'manufacturing.error.version'))

  // The BOM in use before this order touches anything: what `saveBom` rewrites, if there is one.
  const bom = (await ours(ctx, 'manufacturing.Bom', { productId: row.productId })).find(
    (entry) => entry.active !== false && bomState(entry) === 'active',
  )
  if (use.saveBom && bom && !(await mayEditBoms(ctx)))
    return invalid(issue('saveBom', 'manufacturing.error.bomEditDenied'))

  if (row.state === 'draft') {
    const confirmed = (await functions.confirmProduction!.handler(ctx, {
      id: row.id,
      version,
      // Without a BOM the order confirms with no lines, so what was typed for it does not become one.
      ...(row.bomId ? {} : { plan: [] }),
    })) as Row
    if (confirmed.ok === false) return confirmed
  }

  const lines: PlannedLine[] = []
  const pieces = new Map<string, number | null>()
  for (const component of use.components) {
    const uomId = component.uomId || (await templateOf(ctx, component.productId))?.uomId
    const own = await productUnit(ctx, component.productId, uomId, component.quantity)
    if (!own) return unitRefused(ctx, component.productId)
    const line = lines.find((entry) => entry.productId === component.productId)
    if (line) line.quantity = exact(Number(line.quantity) + own.quantity)
    else
      lines.push({
        id: '',
        productId: component.productId,
        uomId: own.uomId,
        quantity: exact(own.quantity),
      })
    // A product written on two lines keeps a count only when both were counted.
    const counted = component.pieces == null ? null : Number(component.pieces)
    const before = line ? pieces.get(component.productId)! : 0
    pieces.set(component.productId, counted === null || before === null ? null : before + counted)
  }
  const recorded = new Map(
    (await consumptionOf(ctx, String(row.id))).map((entry) => [entry.productId, entry]),
  )
  const components: Row[] = []
  for (const line of lines) {
    // A line keeps the unit its order gave it, so its total is brought to that one. A million of that
    // unit is converted, so the rounding of the product's unit does not reach the factor.
    const entry = recorded.get(line.productId)
    let total = Number(line.quantity)
    if (entry && entry.uomId !== line.uomId) {
      const million = await productUnit(ctx, line.productId, entry.uomId, 1_000_000)
      if (!million || !(million.quantity > 0)) return unitRefused(ctx, line.productId)
      total = (total * 1_000_000) / million.quantity
    }
    const count = pieces.get(line.productId)
    components.push({
      productId: line.productId,
      consumed: exact(total),
      ...(count == null ? {} : { [COUNTED_PIECES]: String(count) }),
    })
  }
  // What was recorded before and the report leaves out would stay used beside it, so it is posted as
  // nothing used, which the record refuses by name.
  for (const entry of recorded.values())
    if (Number(entry.consumed) > 1e-9 && !lines.some((line) => line.productId === entry.productId))
      components.push({ productId: entry.productId, consumed: '0' })
  if (components.length) {
    // Accepting the report is the confirmation a BOM that warns asks for.
    const args: InputRow = { id: row.id, components, confirmOveruse: true }
    approvedUses.set(args, { reportedBy: use.reportedBy })
    const used = (await functions.consumeProduction!.handler(ctx, args)) as Row
    if (used.ok === false) return used
  }

  row = (await read())!
  const made = quantity - Number(row.quantityProduced ?? 0)
  if (made < -1e-9) return invalid(issue('quantity', 'manufacturing.error.invalid'))
  if (made > 1e-9) {
    const output = (await functions.recordOutput!.handler(ctx, {
      id: row.id,
      quantity: exact(made),
    })) as Row
    if (output.ok === false) return output
  }

  // The product is made, so its operations are over; those nobody timed keep no minutes.
  for (const work of await ours(ctx, 'manufacturing.WorkOrder', { productionId: row.id })) {
    if (['done', 'cancelled'].includes(String(work.state))) continue
    await ctx.db.update(
      'manufacturing.WorkOrder',
      { id: work.id },
      {
        state: 'done',
        durationActual: await closeRun(ctx, work, null),
        startedAt: null,
        finishedAt: now(),
        version: Number(work.version) + 1,
      },
    )
  }

  row = (await read())!
  const closed = await closeRecorded(
    ctx,
    row,
    await ours(ctx, 'manufacturing.WorkOrder', { productionId: row.id }),
    use.rest ?? 'close',
    true,
  )
  if (closed.ok === false || !use.saveBom || !lines.length) return { ...closed, bomId: null }

  if (bom) {
    const bomLines = (await ours(ctx, 'manufacturing.BomLine', { bomId: bom.id })).sort(
      (a, b) => Number(a.sequence) - Number(b.sequence),
    )
    await rewriteBomFromOrder(ctx, bom, bomLines, quantity / Number(bom.productQty), lines)
    return { ...closed, bomId: bom.id }
  }
  // An order confirmed with materials may have made a BOM of this name, since put away.
  const own = `${String(row.id)}:bom`
  const taken = (await ours(ctx, 'manufacturing.Bom', { id: own })).length > 0
  const bomId = taken ? `${own}:${crypto.randomUUID()}` : own
  await saveBomFromOrder(ctx, { ...row, productQty: exact(quantity) }, bomId, lines)
  await ctx.db.update('manufacturing.Production', { id: row.id }, { bomId })
  return { ...closed, bomId }
}

/** What a function that calls `closeWithActualUse` touches. */
export const ACTUAL_USE_EFFECTS: string[] = [
  ...new Set([
    ...effectsOf(
      functions.confirmProduction,
      functions.consumeProduction,
      functions.recordOutput,
      functions.completeProduction,
    ),
    ...saveBomEffects,
    ...RECORDING_EFFECTS,
    ...REPORT_EFFECTS,
    ...LOG_EFFECTS,
  ]),
]
