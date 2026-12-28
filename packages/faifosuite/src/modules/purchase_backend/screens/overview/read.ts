import type { Route, ServeContext } from '@faifoapp/ketjs'
import { optionalRead } from '../../../backend/optional-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { purchaseSetup } from '../setup.ts'
import type { PurchaseOverviewAnswer } from './island.tsx'

/** What the overview shows: every order this viewer may list, with its vendor and receiving warehouse. */
export const overviewAnswer = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
): Promise<PurchaseOverviewAnswer> => {
  const [orders, data, warehouses, manifest] = await Promise.all([
    ctx.call('purchase.listOrders', {}, url, req) as Promise<AnyRow[]>,
    purchaseSetup(ctx, url, req),
    optionalRead<AnyRow[]>(ctx, 'stock.listWarehouses', {}, url, req, []),
    ctx.live(req),
  ])
  const lang = ctx.localeOf(url, req) === 'en' ? 'en' : 'vi'
  return {
    lang,
    messages: Object.fromEntries(
      Object.entries(manifest.messages?.[lang] ?? {}).flatMap(([key, value]) =>
        typeof value === 'string' &&
        ['purchase_backend.', 'backend.', 'ui.'].some((prefix) => key.startsWith(prefix))
          ? [[key, value]]
          : [],
      ),
    ),
    orders: orders.map((row) => {
      const type = row.replenishmentGroup
        ? data.pickingTypes.find((entry) => entry.id === row.pickingTypeId)
        : null
      return {
        id: row.id,
        name: row.name,
        state: row.state,
        partnerName: data.vendors.find((partner) => partner.id === row.partnerId)?.name ?? row.partnerId,
        warehouseName: type
          ? (warehouses.find((entry) => entry.id === type.warehouseId)?.name ?? type.name)
          : undefined,
        replenishmentGroup: row.replenishmentGroup,
        invoiceStatus: row.invoiceStatus,
        amountTotal: row.amountTotal,
        currency: row.currency,
      }
    }),
    pickingTypes: data.pickingTypes.length,
    vendors: data.vendors.length,
  }
}
