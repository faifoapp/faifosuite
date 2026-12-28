import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { recordModalCreateHref, recordModalHref } from '../../../../ui/record-islands.tsx'
import { adminClientPage } from '../../../backend/client-page.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { warehouseListSearch } from '../../search.ts'
import { createOpen, createRecord, createRoute } from '../catalogue-create.ts'
import { invalidMessage, searchedRows } from '../page-route.ts'
import { warehousesPageView } from './page.tsx'
import { inScope } from '../../../../ui/scope.ts'

const WAREHOUSES_PATH = '/admin/stock/warehouses'
const create = {
  collection: WAREHOUSES_PATH,
  save: 'stock.saveWarehouse',
  values: (form: Record<string, string>) => ({
    name: form.name ?? '',
    code: form.code ?? '',
    receptionSteps: form.receptionSteps || 'one_step',
    deliverySteps: form.deliverySteps || 'ship_only',
  }),
}

const warehouses =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') return createRecord(ctx, url, req, create)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    if (!(await ctx.allows('stock.listWarehouses', url, req))) return text('Forbidden', { status: 403 })
    const optional = (fn: string) => optionalRead<AnyRow[] | null>(ctx, fn, {}, url, req, null)
    const [rows, locations, pickings, pickingTypes, canCreate] = await Promise.all([
      ctx.call('stock.listWarehouses', {}, url, req) as Promise<AnyRow[]>,
      optional('stock.listLocations'),
      optional('stock.listPickings'),
      optional('stock.listPickingTypes'),
      ctx.allows('stock.saveWarehouse', url, req),
    ])
    const warehouseOf = new Map((pickingTypes ?? []).map((type) => [String(type.id), type.warehouseId]))
    return adminClientPage(ctx, url, req, {
      title: 'stock_backend.warehouses',
      words: ['stock_backend.'],
      view: warehousesPageView,
      prepare: async (_) => ({
        ...(await searchedRows(ctx, url, req, _, {
          spec: warehouseListSearch,
          name: 'stock-warehouse',
          placeholder: _('stock_backend.warehouses'),
          rows: rows.map((row) => ({
            id: String(row.id),
            name: String(row.name),
            code: String(row.code),
            receptionSteps: String(row.receptionSteps),
            deliverySteps: String(row.deliverySteps),
            locationCount: locations?.filter((location) => location.warehouseId === row.id).length ?? null,
            transferCount:
              pickings && pickingTypes
                ? pickings.filter((picking) => warehouseOf.get(String(picking.pickingTypeId)) === row.id)
                    .length
                : null,
            href: recordModalHref(url, { kind: 'stock.warehouse', id: String(row.id) }),
          })),
        })),
        createHref: canCreate ? recordModalCreateHref(url, { kind: 'stock.warehouse' }) : null,
        create: createOpen(url)
          ? {
              action: inScope(url, `${WAREHOUSES_PATH}/new`),
              cancelHref: inScope(url, WAREHOUSES_PATH),
              errors: invalidMessage(url, _),
            }
          : null,
      }),
    })
  }

export const warehousesRoutes = {
  [WAREHOUSES_PATH]: warehouses,
  [`${WAREHOUSES_PATH}/new`]: createRoute(create),
}
