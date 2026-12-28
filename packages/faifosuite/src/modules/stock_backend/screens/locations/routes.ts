import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { recordModalCreateHref, recordModalHref } from '../../../../ui/record-islands.tsx'
import { adminClientPage } from '../../../backend/client-page.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { locationListSearch } from '../../search.ts'
import { createOpen, createRecord, createRoute } from '../catalogue-create.ts'
import {
  completeLocationName,
  invalidMessage,
  readNamed,
  recordOptions,
  searchedRows,
} from '../page-route.ts'
import { locationsPageView } from './page.tsx'
import { LOCATIONS_PATH } from './paths.ts'
import { inScope } from '../../../../ui/scope.ts'

const create = {
  collection: LOCATIONS_PATH,
  save: 'stock.saveLocation',
  values: (form: Record<string, string>) => ({
    name: form.name ?? '',
    usage: form.usage || 'internal',
    ...(form.parentId ? { parentId: form.parentId } : {}),
    ...(form.warehouseId ? { warehouseId: form.warehouseId } : {}),
  }),
}

const locations =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') return createRecord(ctx, url, req, create)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    if (!(await ctx.allows('stock.listLocations', url, req))) return text('Forbidden', { status: 403 })
    const [rows, warehouses, quants, canCreate] = await Promise.all([
      readNamed(ctx, url, req, 'stock.listLocations'),
      readNamed(ctx, url, req, 'stock.listWarehouses'),
      optionalRead<AnyRow[] | null>(ctx, 'stock.listQuants', {}, url, req, null),
      ctx.allows('stock.saveLocation', url, req),
    ])
    const byId = new Map(rows.map((row) => [String(row.id), row]))
    const nameById = new Map(rows.map((row) => [String(row.id), String(row.name)]))
    const warehouseById = new Map(warehouses.map((row) => [String(row.id), String(row.name)]))
    const productsAt = new Map<unknown, Set<unknown>>()
    for (const quant of quants ?? [])
      if (Number(quant.quantity) > 0)
        productsAt.set(quant.locationId, (productsAt.get(quant.locationId) ?? new Set()).add(quant.productId))
    return adminClientPage(ctx, url, req, {
      title: 'stock_backend.locations',
      words: ['stock_backend.'],
      view: locationsPageView,
      prepare: async (_) => ({
        ...(await searchedRows(ctx, url, req, _, {
          spec: locationListSearch,
          name: 'stock-location',
          placeholder: _('stock_backend.locations'),
          rows: rows.map((row) => {
            const parent = byId.get(String(row.parentId))
            return {
              id: String(row.id),
              completeName: completeLocationName(row, nameById),
              parentLocation: parent ? completeLocationName(parent, nameById) : '',
              productCount: quants ? (productsAt.get(row.id)?.size ?? 0) : null,
              usage: String(row.usage),
              warehouse: warehouseById.get(String(row.warehouseId)) ?? '',
              href: recordModalHref(url, { kind: 'stock.location', id: String(row.id) }),
            }
          }),
        })),
        createHref: canCreate ? recordModalCreateHref(url, { kind: 'stock.location' }) : null,
        create: createOpen(url)
          ? {
              warehouses: recordOptions(warehouses),
              parents: rows.map((row) => ({
                value: String(row.id),
                label: completeLocationName(row, nameById),
              })),
              action: inScope(url, `${LOCATIONS_PATH}/new`),
              cancelHref: inScope(url, LOCATIONS_PATH),
              errors: invalidMessage(url, _),
            }
          : null,
      }),
    })
  }

export const locationsRoutes = {
  [LOCATIONS_PATH]: locations,
  [`${LOCATIONS_PATH}/new`]: createRoute(create),
}
