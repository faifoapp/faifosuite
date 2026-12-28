// What the staff screen for website selling reads: every retail site of the company with its
// store settings, or what it still lacks before it can take an order.

import { asc, defineFn, from } from '@faifoapp/ketjs'
import type { Ctx, FnSpec, Row } from '@faifoapp/ketjs'
import { canManageStructure } from '../website/access.ts'
import { digest, retailSite } from './functions.ts'

/**
 * One store's settings as a person saw them, `''` when there were none. A save that names another
 * version than the stored one is refused, so the second of two people editing is told.
 */
export const storeVersion = (row: Row | null | undefined): string =>
  row
    ? digest(
        JSON.stringify([
          row.warehouseId,
          row.pricelistId ?? null,
          row.defaultUomId,
          row.orderPolicy,
          row.active === true,
          row.chatPrices === true,
        ]),
      ).slice(0, 24)
    : ''

/**
 * Which price list chat orders take for a customer without their own: the marked store's, else the
 * only one the selling stores agree on. `unmarked` is stores disagreeing with none of them chosen.
 */
const chatPriceState = (stores: Row[], lists: Map<string, Row>) => {
  const usable = stores.filter(
    (row) => row.active === true && lists.get(String(row.pricelistId))?.active === true,
  )
  const marked = usable.filter((row) => row.chatPrices === true)
  const found = [...new Set((marked.length ? marked : usable).map((row) => String(row.pricelistId)))]
  if (!found.length) return { state: 'none', pricelistId: null }
  return found.length === 1
    ? { state: 'one', pricelistId: found[0] }
    : { state: 'unmarked', pricelistId: null }
}

const named = async (ctx: Ctx, model: 'pricing.Pricelist' | 'stock.Warehouse' | 'uom.Unit') => {
  const table = ctx.table(model)
  return (await ctx.db.all(from(table).orderBy(asc(table.name), asc(table.id)))).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    active: row.active !== false,
  }))
}

export const sellingFunctions: Record<string, FnSpec> = {
  sellingSettings: defineFn({
    input: {},
    output: { sites: 'json', pricelists: 'json', warehouses: 'json', units: 'json', chat: 'json' },
    effects: [
      'read:website.Site',
      'read:website.SiteMember',
      'read:website_retail.StoreSettings',
      'read:pricing.Pricelist',
      'read:stock.Warehouse',
      'read:uom.Unit',
    ],
    handler: async (ctx: Ctx) => {
      const pricelists = await named(ctx, 'pricing.Pricelist')
      const warehouses = await named(ctx, 'stock.Warehouse')
      const units = await named(ctx, 'uom.Unit')
      const stores = await ctx.db.select('website_retail.StoreSettings', {})
      const lists = new Map<string, Row>(pricelists.map((row) => [row.id, row]))
      const sites = []
      for (const found of await ctx.db.select('website.Site', { companyId: ctx.scope.company })) {
        if (!(await retailSite(ctx, found.id)) || !(await canManageStructure(ctx, found.id))) continue
        const row = stores.find((store) => store.siteId === found.id) ?? null
        const warehouse = warehouses.find((item) => item.id === String(row?.warehouseId))
        const unit = units.find((item) => item.id === String(row?.defaultUomId))
        sites.push({
          siteId: String(found.id),
          name: String(found.title ?? found.name),
          version: storeVersion(row),
          missing: [...(warehouse?.active ? [] : ['warehouse']), ...(unit?.active ? [] : ['unit'])],
          settings: row
            ? {
                id: String(row.id),
                warehouseId: String(row.warehouseId),
                pricelistId: row.pricelistId ? String(row.pricelistId) : null,
                defaultUomId: String(row.defaultUomId),
                orderPolicy: String(row.orderPolicy),
                active: row.active === true,
                chatPrices: row.chatPrices === true,
              }
            : null,
        })
      }
      sites.sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.siteId.localeCompare(b.siteId))
      return { sites, pricelists, warehouses, units, chat: chatPriceState(stores, lists) }
    },
  }),
}
