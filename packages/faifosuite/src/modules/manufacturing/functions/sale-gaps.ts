import { and, asc, defineFn, eq, from, gte, inArray } from '@faifoapp/ketjs'
import type { Ctx, FnSpec, Row } from '@faifoapp/ketjs'
import { company, ours, type InputRow } from './shared.ts'

/**
 * Lines of confirmed sales that should have a production order and have none. Nothing is stored: the
 * reason is read from what is missing now, so it goes away by itself once the cause does.
 */

/** Why a line has no order; `pending` when nothing stands in the way and the next run drafts it. */
export type SaleGapReason =
  | 'warehouse'
  | 'product'
  | 'unit'
  | 'stockLocation'
  | 'productionLocation'
  | 'bomNotApproved'
  | 'pending'

export type SaleGap = {
  saleOrderId: string
  orderName: string
  saleLineId: string
  productId: string
  productName: string
  quantity: string
  uomId: string | null
  confirmedAt: string
  commitmentDate: string | null
  reason: SaleGapReason
}

/** The job that drafts the missing orders; a deployment without it does not draft from its sales. */
export const SALE_PRODUCTION_JOB = 'manufacturing.draftMissingSaleProductions'

/** Sales confirmed longer ago are left alone: what they needed was made some other way. */
const WINDOW_MS = 30 * 86_400_000
const LIVE = ['sale', 'done']
const CHUNK = 200

export const SALE_GAP_EFFECTS = [
  'read:sale.Order',
  'read:sale.OrderLine',
  'read:manufacturing.Production',
  'read:manufacturing.Bom',
  'read:manufacturing.MakeToOrder',
  'read:stock.Warehouse',
  'read:stock.Location',
  'read:product.Product',
  'read:product.Template',
]

const chunks = <T>(items: readonly T[]): T[][] => {
  const out: T[][] = []
  for (let at = 0; at < items.length; at += CHUNK) out.push(items.slice(at, at + CHUNK))
  return out
}

const byIds = async (ctx: Ctx, model: string, field: string, ids: readonly string[], own = true) => {
  const table = ctx.table(model)
  const rows: Row[] = []
  for (const part of chunks([...new Set(ids)]))
    rows.push(
      ...((await ctx.db.all(
        from(table).where(
          own
            ? and(eq(table.companyId, company(ctx)), inArray(table[field]!, part))
            : inArray(table[field]!, part),
        ),
      )) as Row[]),
    )
  return rows
}

const bomState = (row: Row) => String(row.state ?? (row.active === false ? 'archived' : 'active'))

type Made = { bom: boolean; waiting: boolean }

/**
 * The products a sale drafts an order for, as `madeForSale` decides it for one, plus those whose
 * only make-to-order BOM still waits for its approval.
 */
const madeProducts = async (ctx: Ctx): Promise<Map<string, Made>> => {
  const made = new Map<string, Made>()
  const listed = (await ours(ctx, 'manufacturing.MakeToOrder')).map((row) => String(row.productId))
  const asked = (await ours(ctx, 'manufacturing.Bom', { toOrder: true })).map((row) => String(row.productId))
  const boms = await byIds(ctx, 'manufacturing.Bom', 'productId', [...listed, ...asked])
  for (const productId of new Set([...listed, ...asked])) {
    const own = boms.filter((row) => String(row.productId) === productId)
    const active = own.find((row) => bomState(row) === 'active')
    if (listed.includes(productId) || active?.toOrder === true)
      made.set(productId, { bom: active !== undefined, waiting: false })
    else if (
      !active &&
      own.some((row) => row.toOrder === true && ['draft', 'review'].includes(bomState(row)))
    )
      made.set(productId, { bom: false, waiting: true })
  }
  return made
}

/**
 * An order still standing makes what its line asks for: one of the product the line had before does
 * not, so the line needs its own.
 */
export const makesLine = (production: Row, line: Row) =>
  production.state !== 'cancelled' &&
  (production.productId == null || String(production.productId) === String(line.productId))

/** What stands in the way of an order for the line, in the order someone would put it right. */
const blockers = async (ctx: Ctx, orders: readonly Row[], lines: readonly Row[]) => {
  const warehouses = new Set(
    (
      await byIds(
        ctx,
        'stock.Warehouse',
        'id',
        orders.filter((order) => order.warehouseId != null).map((order) => String(order.warehouseId)),
      )
    ).map((row) => String(row.id)),
  )
  const stock = new Set(
    (
      await byIds(
        ctx,
        'stock.Location',
        'id',
        [...warehouses].map((id) => `${id}:stock`),
      )
    )
      .filter((row) => ['internal', 'transit'].includes(String(row.usage)))
      .map((row) => String(row.id)),
  )
  const making = (await ours(ctx, 'stock.Location', { usage: 'production' })).some(
    (row) => row.active !== false,
  )
  const products = new Map(
    (
      await byIds(
        ctx,
        'product.Product',
        'id',
        lines.map((line) => String(line.productId)),
        false,
      )
    ).map((row) => [String(row.id), row]),
  )
  const templates = new Map(
    (
      await byIds(
        ctx,
        'product.Template',
        'id',
        [...products.values()].map((row) => String(row.templateId)),
        false,
      )
    ).map((row) => [String(row.id), row]),
  )
  return (order: Row, line: Row, made: Made): SaleGapReason => {
    const product = products.get(String(line.productId))
    const template = product && templates.get(String(product.templateId))
    if (made.waiting) return 'bomNotApproved'
    if (
      !product ||
      !template ||
      (!made.bom && (product.active === false || template.active === false || template.type !== 'goods'))
    )
      return 'product'
    if (!template.uomId) return 'unit'
    if (order.warehouseId == null || !warehouses.has(String(order.warehouseId))) return 'warehouse'
    if (!stock.has(`${String(order.warehouseId)}:stock`)) return 'stockLocation'
    return making ? 'pending' : 'productionLocation'
  }
}

/**
 * The lines still to deliver on sales confirmed in the last 30 days whose product is made to order
 * and that no order covers. An order someone cancelled by hand covers its line: they decided.
 * One the sale itself cancelled (it carries `saleNotice`), or of another product, does not.
 */
export async function saleGaps(ctx: Ctx, saleOrderId?: string | null): Promise<SaleGap[]> {
  const made = await madeProducts(ctx)
  if (!made.size) return []
  const O = ctx.table('sale.Order')
  const L = ctx.table('sale.OrderLine')
  const orders = (await ctx.db.all(
    from(O)
      .where(
        and(
          eq(O.companyId, company(ctx)),
          inArray(O.state, LIVE),
          gte(O.confirmedAt!, new Date(Date.now() - WINDOW_MS).toISOString()),
          ...(saleOrderId ? [eq(O.id, saleOrderId)] : []),
        ),
      )
      .orderBy(asc(O.confirmedAt!), asc(O.id)),
  )) as Row[]
  if (!orders.length) return []
  const lines: Row[] = []
  for (const orderIds of chunks(orders.map((order) => String(order.id))))
    for (const productIds of chunks([...made.keys()]))
      lines.push(
        ...((await ctx.db.all(
          from(L).where(
            and(
              eq(L.companyId, company(ctx)),
              inArray(L.orderId, orderIds),
              inArray(L.productId!, productIds),
            ),
          ),
        )) as Row[]),
      )
  const open = lines.filter(
    (line) =>
      !line.displayType &&
      Number(line.productUomQty) > 0 &&
      Number(line.qtyDelivered ?? 0) < Number(line.productUomQty),
  )
  if (!open.length) return []
  const productions = await byIds(
    ctx,
    'manufacturing.Production',
    'saleLineId',
    open.map((line) => String(line.id)),
  )
  const missing = open.filter(
    (line) =>
      !productions.some(
        (row) =>
          row.saleLineId === line.id &&
          (makesLine(row, line) ||
            (row.state === 'cancelled' && row.saleNotice == null && row.productId === line.productId)),
      ),
  )
  if (!missing.length) return []
  const reasonOf = await blockers(ctx, orders, missing)
  return orders.flatMap((order) =>
    missing
      .filter((line) => line.orderId === order.id)
      .sort(
        (a, b) =>
          Number(a.sequence ?? 0) - Number(b.sequence ?? 0) || String(a.id).localeCompare(String(b.id)),
      )
      .map((line) => ({
        saleOrderId: String(order.id),
        orderName: String(order.name),
        saleLineId: String(line.id),
        productId: String(line.productId),
        productName: String(line.name ?? line.productId),
        quantity: String(line.productUomQty),
        uomId: line.productUomId == null ? null : String(line.productUomId),
        confirmedAt: String(order.confirmedAt),
        commitmentDate: order.commitmentDate == null ? null : String(order.commitmentDate),
        reason: reasonOf(order, line, made.get(String(line.productId))!),
      })),
  )
}

export const listSalesWithoutProductionsHandler = async (ctx: Ctx, args: InputRow) =>
  ctx.manifest.jobs[SALE_PRODUCTION_JOB]
    ? saleGaps(ctx, args.saleOrderId == null ? null : String(args.saleOrderId))
    : []

export const saleGapFunctions: Record<string, FnSpec> = {
  /**
   * Lines of confirmed sales that should have a production order and have none, oldest sale first,
   * each with why: for one sale (its page), or for every sale of the company (closing the day).
   * Empty in a deployment that does not draft orders from its sales.
   */
  listSalesWithoutProductions: defineFn({
    input: { saleOrderId: 'id?' },
    output: {
      saleOrderId: 'id',
      orderName: 'text',
      saleLineId: 'id',
      productId: 'id',
      productName: 'text',
      quantity: 'decimal',
      uomId: 'id?',
      confirmedAt: 'datetime',
      commitmentDate: 'datetime?',
      reason: 'text',
    },
    effects: SALE_GAP_EFFECTS,
    handler: listSalesWithoutProductionsHandler,
  }),
}
