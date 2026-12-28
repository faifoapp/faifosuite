import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { formatDateTime } from '../../../../ui/date-format.ts'
import { formatNumber } from '../../../../ui/number-format.ts'
import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { adminClientPage } from '../../../backend/client-page.ts'
import { timezoneOf } from '../../../backend/screen.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { stockRecordHref } from '../../record-navigation.ts'
import { lotListSearch } from '../../search.ts'
import { createOpen, createRecord, createRoute } from '../catalogue-create.ts'
import { invalidMessage, readNamed, searchedRows } from '../page-route.ts'
import { lotCondition } from './condition.ts'
import { lotsPageView } from './page.tsx'
import { LOTS_PATH } from './paths.ts'
import { inScope } from '../../../../ui/scope.ts'

const create = {
  collection: LOTS_PATH,
  save: 'stock.createLot',
  values: (form: Record<string, string>) => ({
    productId: form.productId ?? '',
    name: form.name ?? '',
    ref: form.ref || null,
    note: form.note || null,
  }),
}

const variantOptions = (products: AnyRow[]) =>
  products.flatMap((template) =>
    (Array.isArray(template.variants) ? (template.variants as AnyRow[]) : [])
      .filter((variant) => variant.active !== false)
      .map((variant) => ({
        value: String(variant.id),
        label: variant.defaultCode
          ? `${String(template.name)} · ${String(variant.defaultCode)}`
          : String(template.name),
      })),
  )

const lots =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') return createRecord(ctx, url, req, create)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    const lang = ctx.localeOf(url, req)
    const [rows, products, locations, quants, warehouses, timeZone, canCreate] = await Promise.all([
      ctx.call('stock.listLots', {}, url, req) as Promise<AnyRow[]>,
      ctx.call('stock.listStorableProducts', {}, url, req) as Promise<AnyRow[]>,
      ctx.call('stock.listLocations', {}, url, req) as Promise<AnyRow[]>,
      ctx.call('stock.listQuants', {}, url, req) as Promise<AnyRow[]>,
      readNamed(ctx, url, req, 'stock.listWarehouses'),
      // A lot expires on a day where the company keeps its books, not where the server runs.
      timezoneOf(ctx, url, req),
      ctx.allows('stock.saveLot', url, req),
    ])
    const productOptions = variantOptions(products)
    const productById = new Map(productOptions.map((product) => [product.value, product.label]))
    const warehouseNames = new Map(warehouses.map((row) => [String(row.id), String(row.name)]))
    // K51: the warehouses holding some of each lot, by name.
    const stockLocations = new Map(
      locations
        .filter((location) => ['internal', 'transit'].includes(String(location.usage)))
        .map((location) => [
          String(location.id),
          warehouseNames.get(String(location.warehouseId ?? '')) ?? '',
        ]),
    )
    const onHandByLot = new Map<string, number>()
    const warehousesByLot = new Map<string, Set<string>>()
    for (const quant of quants) {
      const lotId = String(quant.lotId ?? '')
      const warehouse = stockLocations.get(String(quant.locationId))
      if (!lotId || warehouse === undefined) continue
      onHandByLot.set(lotId, (onHandByLot.get(lotId) ?? 0) + Number(quant.quantity ?? 0))
      if (warehouse && Number(quant.quantity) > 0)
        warehousesByLot.set(lotId, (warehousesByLot.get(lotId) ?? new Set()).add(warehouse))
    }
    const now = Date.now()
    return adminClientPage(ctx, url, req, {
      title: 'stock_backend.lots',
      words: ['stock_backend.lot', 'stock_backend.action.', 'stock_backend.field.'],
      view: lotsPageView,
      prepare: async (_) => ({
        ...(await searchedRows(ctx, url, req, _, {
          spec: lotListSearch,
          name: 'stock-lot',
          placeholder: _('stock_backend.lots'),
          rows: rows.map((row) => {
            const id = String(row.id)
            const onHand = onHandByLot.get(id) ?? 0
            return {
              id,
              name: String(row.name),
              product: productById.get(String(row.productId)) ?? String(row.productId),
              reference: String(row.ref ?? ''),
              onHand: formatNumber(lang, onHand, 6),
              onHandValue: onHand,
              active: row.active !== false,
              condition: lotCondition(row, onHand, now),
              warehouses: [...(warehousesByLot.get(id) ?? [])].sort().join(', '),
              expiry: row.expirationDate
                ? formatDateTime(lang === 'vi' ? 'vi-VN' : 'en-US', new Date(String(row.expirationDate)), {
                    dateStyle: 'short',
                    timeZone,
                  })
                : '',
              href: stockRecordHref(url, LOTS_PATH, id, true),
            }
          }),
        })),
        createHref: canCreate ? recordModalCreateHref(url, { kind: 'stock.lot' }) : null,
        create: createOpen(url)
          ? {
              products: productOptions,
              action: inScope(url, `${LOTS_PATH}/new`),
              cancelHref: inScope(url, LOTS_PATH),
              errors: invalidMessage(url, _),
            }
          : null,
      }),
    })
  }

export const lotsRoutes = {
  [LOTS_PATH]: lots,
  // A link here opens the lot's record form over the list, which knows more fields than the native one.
  [`${LOTS_PATH}/new`]: createRoute(create, (url) =>
    recordModalCreateHref(inScope(url, LOTS_PATH), { kind: 'stock.lot' }),
  ),
}
