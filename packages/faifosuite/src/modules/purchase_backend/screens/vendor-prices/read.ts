import { formatMoney } from '../../../../ui/format.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListAnswer, rowListTarget } from '../../../backend/row-list-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { vendorPricelistListSearch } from '../../search.ts'
import { vendorPriceCollection } from '../../vendor-price-navigation.ts'
import { purchaseGroupLabel } from '../orders/read.ts'
import { purchaseSetup } from '../setup.ts'
import { vendorPriceSearchOptions, vendorPriceValidity } from './props.ts'

/** One page of vendor prices for the islands, answered to whoever may open the list. */
export const vendorPricesRead = rowListReadRoute(async (ctx, url, req, href) => {
  if (!(await ctx.allows('purchase.listSupplierInfo', url, req))) return null
  const target = rowListTarget(url, href, vendorPriceCollection)
  if (!target) return undefined
  const _ = ctx.translate(ctx.localeOf(url, req))
  const [prices, setup, templates] = await Promise.all([
    ctx.call('purchase.listSupplierInfo', {}, url, req) as Promise<AnyRow[]>,
    purchaseSetup(ctx, url, req),
    optionalRead<AnyRow[]>(ctx, 'product.listTemplates', {}, url, req, []),
  ])
  const vendorNames = new Map(setup.vendors.map((row) => [row.id, row.name]))
  const productNames = new Map(templates.filter((row) => row.purchaseOk).map((row) => [row.id, row.name]))
  const rows: AnyRow[] = prices.map((row) => ({
    ...row,
    partnerName: vendorNames.get(row.partnerId) ?? row.partnerId,
    productNameDisplay: productNames.get(row.productTemplateId) ?? row.productTemplateId,
  }))
  return rowListAnswer(ctx, url, req, {
    spec: vendorPricelistListSearch,
    rows,
    target,
    search: vendorPriceSearchOptions(_),
    groupLabel: (key, value) => purchaseGroupLabel(_, key, value),
    view: (row) => ({
      id: String(row.id),
      vendor: String(row.partnerName),
      product: String(row.productNameDisplay),
      min: String(row.minQty),
      price: formatMoney(_, row.price, setup.companies[0]?.currency),
      discount: `${row.discount}%`,
      delay: String(row.delay),
      validity: vendorPriceValidity(_, row),
    }),
  })
})
