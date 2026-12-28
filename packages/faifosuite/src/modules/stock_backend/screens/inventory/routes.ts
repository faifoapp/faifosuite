import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { formatDateTime } from '../../../../ui/date-format.ts'
import { recordModalCreateHref, recordModalHref } from '../../../../ui/record-islands.tsx'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { productPageLink } from '../../../backend/product-page.ts'
import { timezoneOf } from '../../../backend/screen.ts'
import type { AnyRow, Req } from '../../../backend/screen.ts'
import { lotAvailable } from '../../../stock/lot-policy.ts'
import { inventoryListSearch } from '../../search.ts'
import { COUNTS_PATH } from '../counts/shared.ts'
import { LOCATIONS_PATH } from '../locations/paths.ts'
import { crossSite, invalidMessage, readNamed, searchedRows } from '../page-route.ts'
import { inventoryCountContext } from './context.ts'
import { inventoryPageView } from './page.tsx'
import { inScope } from '../../../../ui/scope.ts'

const INVENTORY_PATH = '/admin/stock/inventory'

const requestCount = async (ctx: ServeContext, url: URL, req: Req) => {
  if (crossSite(req)) return text('Forbidden', { status: 403 })
  const form = await readForm(req)
  const result = (await ctx.call(
    'stock.requestInventoryCount',
    {
      id: randomUUID(),
      productId: form.productId ?? '',
      locationId: form.locationId ?? '',
      countedQuantity: form.countedQuantity || '0',
      ...(form.lotId ? { lotId: form.lotId } : {}),
    },
    url,
    req,
  )) as AnyRow
  return seeOther(
    result.ok
      ? recordModalHref(inScope(url, COUNTS_PATH), { kind: 'stock.countSession', id: String(result.id) })
      : inScope(url, `${INVENTORY_PATH}?invalid=1`),
  )
}

const inventory =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') return requestCount(ctx, url, req)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    const lang = ctx.localeOf(url, req)
    const [quants, templates, locations, lots] = await Promise.all([
      ctx.call('stock.listQuants', {}, url, req) as Promise<AnyRow[]>,
      ctx.call('stock.listStorableProducts', {}, url, req) as Promise<AnyRow[]>,
      readNamed(ctx, url, req, 'stock.listLocations'),
      readNamed(ctx, url, req, 'stock.listLots'),
    ])
    const products = templates.flatMap((template) =>
      (Array.isArray(template.variants) ? (template.variants as AnyRow[]) : [])
        .filter((variant) => variant.active !== false)
        .map((variant) => ({
          id: String(variant.id),
          name: String(template.name),
          reference: String(variant.defaultCode ?? ''),
          templateId: String(template.id),
        })),
    )
    const productById = new Map(products.map((product) => [product.id, product]))
    const productHref = await productPageLink(ctx, url, req)
    const locationById = new Map(locations.map((location) => [String(location.id), location]))
    const lotById = new Map(lots.map((lot) => [String(lot.id), lot]))
    const now = Date.now()
    // K51: the overview's row of a warehouse opens its stock alone.
    const warehouse = url.searchParams.get('warehouse') ?? ''
    // K58: each row opens what moved it and its replenishment, for whoever may read them.
    const [readsHistory, readsRules] = await Promise.all([
      ctx.allows('stock.listMoveHistory', url, req),
      ctx.allows('stock.listOrderpoints', url, req),
    ])
    const rules = readsRules ? ((await ctx.call('stock.listOrderpoints', {}, url, req)) as AnyRow[]) : []
    const ruleAt = new Map(
      rules
        .filter((rule) => rule.active !== false)
        .map((rule) => [`${String(rule.productId)}|${String(rule.locationId)}`, String(rule.id)] as const),
    )
    // A rule of the row's product and place opens itself; otherwise the rules searched for the product.
    const replenishment = (quant: AnyRow, product: AnyRow | undefined) => {
      const ruleId = ruleAt.get(`${String(quant.productId)}|${String(quant.locationId)}`)
      return ruleId
        ? `/admin/stock/replenishment/${encodeURIComponent(ruleId)}`
        : `/admin/stock/replenishment?q=${encodeURIComponent(String(product?.reference || product?.name || ''))}`
    }
    // The day the goods came in where the company keeps its books, not where the server runs.
    const timeZone = await timezoneOf(ctx, url, req)
    const dateOf = (value: unknown) =>
      value
        ? formatDateTime(lang === 'vi' ? 'vi-VN' : 'en-US', new Date(String(value)), {
            dateStyle: 'short',
            timeZone,
          })
        : ''
    const rows = quants
      .filter((quant) =>
        ['internal', 'transit'].includes(String(locationById.get(String(quant.locationId))?.usage)),
      )
      .filter(
        (quant) =>
          !warehouse || String(locationById.get(String(quant.locationId))?.warehouseId) === warehouse,
      )
      .map((quant) => {
        const product = productById.get(String(quant.productId))
        const quantity = String(quant.quantity)
        const reserved = String(quant.reservedQuantity)
        const lot = quant.lotId ? lotById.get(String(quant.lotId)) : undefined
        // K28: an expired, removed or quarantined lot is still on hand but nothing may take it.
        const blocked = Boolean(quant.lotId) && !lotAvailable(lot, now)
        return {
          id: String(quant.id),
          product: product?.name ?? String(quant.productId),
          productHref: productHref(product?.templateId),
          reference: product?.reference ?? '',
          location: String(locationById.get(String(quant.locationId))?.name ?? quant.locationId),
          lot: String(lot?.name ?? ''),
          expiry: dateOf(lot?.expirationDate),
          blocked,
          inDate: dateOf(quant.inDate),
          historyHref: readsHistory
            ? inScope(
                url,
                `/admin/stock/moves?q=${encodeURIComponent(String(lot?.name || product?.reference || product?.name || ''))}`,
              )
            : null,
          replenishHref: readsRules ? inScope(url, replenishment(quant, product)) : null,
          quantity,
          reserved,
          available: blocked ? '0' : String(Number(quantity) - Number(reserved)),
          href: recordModalHref(url, { kind: 'stock.count', id: String(quant.id) }),
        }
      })
    const canCount = await ctx.allows('stock.requestInventoryCount', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'stock_backend.inventory',
      words: ['stock_backend.inventory', 'stock_backend.adjustment.title', 'stock_backend.invalid'],
      view: inventoryPageView,
      prepare: async (_) => ({
        ...(await searchedRows(ctx, url, req, _, {
          spec: inventoryListSearch,
          name: 'stock-inventory',
          rows,
          groupLabels: false,
        })),
        createHref: canCount ? recordModalCreateHref(url, { kind: 'stock.count' }) : null,
        configured: products.length > 0 && locations.some((row) => row.usage === 'internal'),
        locationsHref: inScope(url, LOCATIONS_PATH),
        applied: url.searchParams.has('applied'),
        errors: invalidMessage(url, _),
      }),
    })
  }

export const inventoryRoutes = {
  [INVENTORY_PATH]: inventory,
  '/admin/stock/count/{id}/context': inventoryCountContext,
}
