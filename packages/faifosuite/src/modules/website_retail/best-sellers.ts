// What sells best on each site, worked out once a day.
//
// A listing's figure is what its product earned over the last 30 days on confirmed orders
// of the company: web orders of this site, chat and counter orders, and not the web orders
// of another site. Orders of the system a shop came from are not imported, so staff can
// give each product an opening figure as of a date. It fades evenly to nothing 30 days
// after that date, while the orders taken since then add up in its place.
//
// The figure is stored rather than summed per visit: a shopper opening the shop page must
// not read a month of order lines.

import { defineFn, defineJob, eq, from, gte, inArray } from '@faifoapp/ketjs'
import type { Ctx, FnSpec, JobSpec, Row } from '@faifoapp/ketjs'
import { canManageStructure } from '../website/access.ts'
import { decimal, retailSite } from './functions.ts'

const WINDOW_MS = 30 * 24 * 60 * 60_000
const SCALE = 6
const MAX_ITEMS = 5_000
const CHUNK = 1_000

type Issue = { field: string; code: string; messageKey: string }
const failure = (field: string, code: string) => ({
  ok: false as const,
  errors: [{ field, code, messageKey: `website_retail.error.${code}` }] as Issue[],
})

/** Money as whole millionths, so a month of lines adds up exactly. */
const units = (value: unknown): bigint => {
  const raw = String(value ?? '0')
  const negative = raw.startsWith('-')
  const [whole = '0', fraction = ''] = (negative ? raw.slice(1) : raw).split('.')
  const total = BigInt(`${whole}${fraction.slice(0, SCALE).padEnd(SCALE, '0')}`)
  return negative ? -total : total
}
const amount = (value: bigint): string => {
  const padded = String(value).padStart(SCALE + 1, '0')
  return `${padded.slice(0, -SCALE)}.${padded.slice(-SCALE)}`.replace(/\.?0+$/, '')
}

const chunked = async (values: unknown[], read: (part: unknown[]) => Promise<Row[]>): Promise<Row[]> => {
  const rows: Row[] = []
  for (let at = 0; at < values.length; at += CHUNK) rows.push(...(await read(values.slice(at, at + CHUNK))))
  return rows
}

type Sale = { siteId: string | null; templateId: string; at: number; amount: bigint }

/** The company's confirmed sales of the window, each with the site it was placed on, if any. */
const recentSales = async (ctx: Ctx, since: Date): Promise<Sale[]> => {
  const company = (await ctx.db.select('company.Company', { id: ctx.scope.company }))[0]
  const Order = ctx.table('sale.Order')
  const orders = (
    await ctx.db.all(
      from(Order)
        .select(Order.id, Order.dateOrder, Order.currency)
        .where(eq(Order.state, 'sale'), gte(Order.dateOrder, since.toISOString())),
    )
  ).filter((order) => order.currency === company?.currency)
  if (!orders.length) return []
  const orderIds = orders.map((order) => order.id)
  const Cart = ctx.table('website_retail.Cart')
  const carts = await chunked(orderIds, (part) =>
    ctx.db.all(from(Cart).select(Cart.id, Cart.orderId, Cart.siteId).where(inArray(Cart.orderId, part))),
  )
  const siteByOrder = new Map(carts.map((cart) => [String(cart.orderId), String(cart.siteId)]))
  const Line = ctx.table('sale.OrderLine')
  const lines = (
    await chunked(orderIds, (part) =>
      ctx.db.all(
        from(Line)
          .select(Line.id, Line.orderId, Line.productId, Line.priceSubtotal)
          .where(inArray(Line.orderId, part)),
      ),
    )
  ).filter((line) => line.productId != null)
  const Product = ctx.table('product.Product')
  const products = await chunked([...new Set(lines.map((line) => line.productId))], (part) =>
    ctx.db.all(from(Product).select(Product.id, Product.templateId).where(inArray(Product.id, part))),
  )
  const templateByProduct = new Map(products.map((row) => [String(row.id), String(row.templateId)]))
  const timeByOrder = new Map(
    orders.map((order) => [String(order.id), new Date(order.dateOrder as string).getTime()]),
  )
  return lines.flatMap((line) => {
    const templateId = templateByProduct.get(String(line.productId))
    if (!templateId) return []
    const orderId = String(line.orderId)
    return [
      {
        siteId: siteByOrder.get(orderId) ?? null,
        templateId,
        at: timeByOrder.get(orderId)!,
        amount: units(line.priceSubtotal),
      },
    ]
  })
}

/** Bring the figures of the company's sites, or of one of them, up to `now`. */
const refresh = async (ctx: Ctx, now: Date, siteId?: unknown): Promise<void> => {
  const sales = await recentSales(ctx, new Date(now.getTime() - WINDOW_MS))
  const byTemplate = new Map<string, Sale[]>()
  for (const sale of sales) {
    const list = byTemplate.get(sale.templateId) ?? []
    list.push(sale)
    byTemplate.set(sale.templateId, list)
  }
  const only = siteId === undefined ? {} : { siteId }
  const held = new Map(
    (await ctx.db.select('website_retail.ListingSales', only)).map((row) => [String(row.listingId), row]),
  )
  for (const listing of await ctx.db.select('website_retail.Listing', only)) {
    const row = held.get(String(listing.id))
    const asOf = row?.openingAt != null ? new Date(row.openingAt as string).getTime() : null
    const left = asOf === null ? 0 : Math.max(0, WINDOW_MS - (now.getTime() - asOf))
    let total = (units(row?.openingAmount) * BigInt(left)) / BigInt(WINDOW_MS)
    for (const sale of byTemplate.get(String(listing.templateId)) ?? []) {
      if (sale.siteId !== null && sale.siteId !== String(listing.siteId)) continue
      // The opening figure already holds everything up to its date.
      if (asOf !== null && sale.at <= asOf) continue
      total += sale.amount
    }
    const figure = amount(total > 0n ? total : 0n)
    if (row) await ctx.db.update('website_retail.ListingSales', { id: row.id }, { amount: figure })
    else if (figure !== '0')
      await ctx.db.insertIfAbsent('website_retail.ListingSales', {
        id: String(listing.id),
        siteId: listing.siteId,
        listingId: listing.id,
        openingAmount: null,
        openingAt: null,
        amount: figure,
      })
  }
}

const REFRESH_EFFECTS = [
  'read:company.Company',
  'read:sale.Order',
  'read:sale.OrderLine',
  'read:product.Product',
  'read:website_retail.Cart',
  'read:website_retail.Listing',
  'read:website_retail.ListingSales',
  'write:website_retail.ListingSales',
]

const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/

export const bestSellerFunctions: Record<string, FnSpec> = {
  /**
   * What products of a site had earned in the 30 days up to `asOf`, from the system the shop
   * came from. Every product must be listed on the site; one bad item writes nothing.
   */
  saveOpeningSales: defineFn({
    input: { siteId: 'id', asOf: 'text', items: 'json' },
    output: { ok: 'bool', saved: 'int?', errors: 'json?' },
    effects: ['read:website.Site', 'read:website.SiteMember', ...REFRESH_EFFECTS],
    idempotent: true,
    agent: true,
    handler: async (ctx: Ctx, args) => {
      if (!(await retailSite(ctx, args.siteId))) return failure('siteId', 'invalidSite')
      if (!(await canManageStructure(ctx, args.siteId)))
        return { ok: false, errors: [{ field: 'siteId', message: 'website.error.forbidden' }] }
      const now = new Date()
      const asOf = new Date(String(args.asOf))
      if (!INSTANT.test(String(args.asOf)) || Number.isNaN(asOf.getTime()) || asOf > now)
        return failure('asOf', 'invalidOpeningDate')
      const items = Array.isArray(args.items) ? (args.items as Row[]) : []
      if (!items.length || items.length > MAX_ITEMS) return failure('items', 'invalidOpeningSales')
      const listings = new Map(
        (await ctx.db.select('website_retail.Listing', { siteId: args.siteId })).map((row) => [
          String(row.templateId),
          row,
        ]),
      )
      const opening = new Map<string, string>()
      for (const [index, item] of items.entries()) {
        const listing = listings.get(String(item?.templateId))
        if (!listing) return failure(`items.${index}.templateId`, 'productUnavailable')
        if (!decimal(item.amount) || opening.has(String(listing.id)))
          return failure(`items.${index}.amount`, 'invalidOpeningSales')
        opening.set(String(listing.id), String(item.amount))
      }
      await ctx.tx(async (tx) => {
        const held = new Set(
          (await tx.db.select('website_retail.ListingSales', { siteId: args.siteId })).map((row) =>
            String(row.id),
          ),
        )
        for (const [listingId, openingAmount] of opening) {
          const values = { openingAmount, openingAt: asOf.toISOString() }
          if (held.has(listingId))
            await tx.db.update('website_retail.ListingSales', { id: listingId }, values)
          else
            await tx.db.insert('website_retail.ListingSales', {
              id: listingId,
              siteId: args.siteId,
              listingId,
              amount: '0',
              ...values,
            })
        }
        await refresh(tx, now, args.siteId)
      })
      return { ok: true, saved: opening.size }
    },
  }),
}

export const bestSellerJobs: Record<string, JobSpec> = {
  /** Every night, one run for each company that lists products on a site. */
  sweepBestSellers: defineJob({
    schedule: { dailyAt: '03:00', timezone: 'Asia/Ho_Chi_Minh' },
    input: {},
    crossCompany: true,
    effects: ['read:website_retail.Listing', 'enqueue:website_retail.refreshBestSellers'],
    idempotent: true,
    handler: async (ctx) => {
      const Listing = ctx.table('website_retail.Listing')
      for (const group of await ctx.db.group(from(Listing).groupBy({ col: Listing.companyId! }))) {
        const company = String(group.key[0])
        await ctx.jobs.enqueue(
          'website_retail.refreshBestSellers',
          {},
          { company, uniqueKey: `website_retail.best-sellers:${company}` },
        )
      }
    },
  }),

  refreshBestSellers: defineJob({
    input: {},
    effects: REFRESH_EFFECTS,
    idempotent: true,
    timeoutMs: 600_000,
    handler: async (ctx) => {
      if (ctx.scope.company) await refresh(ctx, new Date())
    },
  }),
}
