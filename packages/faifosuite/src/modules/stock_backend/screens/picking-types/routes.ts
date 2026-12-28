import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { recordModalCreateHref, recordModalHref } from '../../../../ui/record-islands.tsx'
import { adminClientPage } from '../../../backend/client-page.ts'
import { pickingTypeListSearch } from '../../search.ts'
import { createOpen, createRecord, createRoute } from '../catalogue-create.ts'
import {
  completeLocationName,
  invalidMessage,
  readNamed,
  recordOptions,
  searchedRows,
} from '../page-route.ts'
import { pickingTypesPageView } from './page.tsx'
import { inScope } from '../../../../ui/scope.ts'

const PICKING_TYPES_PATH = '/admin/stock/picking-types'
const create = {
  collection: PICKING_TYPES_PATH,
  save: 'stock.savePickingType',
  values: (form: Record<string, string>) => ({
    name: form.name ?? '',
    code: form.code || 'internal',
    ...(form.warehouseId ? { warehouseId: form.warehouseId } : {}),
    ...(form.defaultLocationSrcId ? { defaultLocationSrcId: form.defaultLocationSrcId } : {}),
    ...(form.defaultLocationDestId ? { defaultLocationDestId: form.defaultLocationDestId } : {}),
    createBackorder: form.createBackorder || 'ask',
  }),
}

const pickingTypes =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') return createRecord(ctx, url, req, create)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    if (!(await ctx.allows('stock.listPickingTypes', url, req))) return text('Forbidden', { status: 403 })
    const [rows, warehouses, locations, canCreate] = await Promise.all([
      readNamed(ctx, url, req, 'stock.listPickingTypes'),
      readNamed(ctx, url, req, 'stock.listWarehouses'),
      readNamed(ctx, url, req, 'stock.listLocations'),
      ctx.allows('stock.savePickingType', url, req),
    ])
    const nameById = new Map(locations.map((row) => [String(row.id), String(row.name)]))
    const locationById = new Map(
      locations.map((row) => [String(row.id), completeLocationName(row, nameById)]),
    )
    const warehouseById = new Map(warehouses.map((row) => [String(row.id), String(row.name)]))
    return adminClientPage(ctx, url, req, {
      title: 'stock_backend.pickingTypes',
      words: ['stock_backend.'],
      view: pickingTypesPageView,
      prepare: async (_) => ({
        ...(await searchedRows(ctx, url, req, _, {
          spec: pickingTypeListSearch,
          name: 'stock-picking-type',
          placeholder: _('stock_backend.pickingTypes'),
          rows: rows.map((row) => ({
            id: String(row.id),
            name: String(row.name),
            code: String(row.code),
            warehouse: warehouseById.get(String(row.warehouseId)) ?? '',
            source: locationById.get(String(row.defaultLocationSrcId)) ?? '',
            destination: locationById.get(String(row.defaultLocationDestId)) ?? '',
            createBackorder: String(row.createBackorder ?? 'ask'),
            href: recordModalHref(url, { kind: 'stock.pickingType', id: String(row.id) }),
          })),
        })),
        createHref: canCreate ? recordModalCreateHref(url, { kind: 'stock.pickingType' }) : null,
        create: createOpen(url)
          ? {
              warehouses: recordOptions(warehouses),
              locations: locations.map((row) => ({
                value: String(row.id),
                label: locationById.get(String(row.id)) ?? String(row.name),
              })),
              action: inScope(url, `${PICKING_TYPES_PATH}/new`),
              cancelHref: inScope(url, PICKING_TYPES_PATH),
              errors: invalidMessage(url, _),
            }
          : null,
      }),
    })
  }

export const pickingTypesRoutes = {
  [PICKING_TYPES_PATH]: pickingTypes,
  [`${PICKING_TYPES_PATH}/new`]: createRoute(create),
}
