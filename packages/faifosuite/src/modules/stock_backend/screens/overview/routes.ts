import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { formatMoney } from '../../../../ui/money-format.ts'
import { recordModalHref } from '../../../../ui/record-islands.tsx'
import { inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { timezoneOf } from '../../../backend/screen.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { reservesStock } from '../../../stock/reservation-policy.ts'
import { transferStatus } from '../../transfer-status.ts'
import { dateTimeLabel, readNamed } from '../page-route.ts'
import { transferHref } from '../transfers/paths.ts'
import { overviewPageView } from './page.tsx'
import { overviewFigures } from './read.ts'

const OVERVIEW_PATH = '/admin/stock'

const overview =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const may = (fn: string) => ctx.allows(fn, url, req)
    // K51: each figure reads the list behind it, and only when the reader may open that list.
    const readIf = async (fn: string, input: Record<string, unknown> = {}) =>
      (await may(fn)) ? await optionalRead<AnyRow[] | null>(ctx, fn, input, url, req, null) : null
    const [rows, locations, pickingTypes, cycles, warehouses, quants, lots, counts, orderpoints] =
      await Promise.all([
        ctx.call('stock.listPickings', {}, url, req) as Promise<AnyRow[]>,
        readNamed(ctx, url, req, 'stock.listLocations'),
        readNamed(ctx, url, req, 'stock.listPickingTypes'),
        optionalRead<AnyRow[]>(ctx, 'stock.listCountCycles', {}, url, req, []),
        readNamed(ctx, url, req, 'stock.listWarehouses'),
        readIf('stock.listQuants'),
        readIf('stock.listLots'),
        readIf('stock.listCountSessions'),
        readIf('stock.getOrderpointCollection'),
      ])
    const requested = url.searchParams.get('warehouse') ?? ''
    const warehouseId = warehouses.some((row) => String(row.id) === requested) ? requested : ''
    const values = (await may('stock.listValuation'))
      ? Object.fromEntries(
          await Promise.all(
            ['', ...warehouses.map((row) => String(row.id))].map(async (id) => {
              const read = (await optionalRead<AnyRow | null>(
                ctx,
                'stock.listValuation',
                { ...(id ? { warehouseId: id } : {}), pageSize: 1 },
                url,
                req,
                null,
              )) as AnyRow | null
              return [id, read ? JSON.stringify([read.totalValue, read.currency]) : null] as const
            }),
          ),
        )
      : null
    const figures = overviewFigures(
      {
        pickings: rows,
        pickingTypes,
        warehouses,
        locations,
        quants,
        lots,
        counts,
        orderpoints,
        values: values
          ? Object.fromEntries(
              Object.entries(values).filter((entry): entry is [string, string] => !!entry[1]),
            )
          : null,
      },
      warehouseId,
      Date.now(),
    )
    return adminClientPage(ctx, url, req, {
      title: 'stock_backend.overview.title',
      words: [
        'stock_backend.overview.',
        'stock_backend.scheduled',
        'stock_backend.transfer',
        'stock_backend.action.',
        'stock_backend.field.',
        'stock_backend.state.',
        'stock_backend.count.title',
      ],
      view: overviewPageView,
      prepare: async (_) => {
        const money = (value: string | null) => {
          if (!value) return '—'
          const [amount, currency] = JSON.parse(value) as [unknown, unknown]
          return formatMoney(_, amount, currency)
        }
        const here = (path: string) => inScope(url, path)
        const timeZone = await timezoneOf(ctx, url, req)
        const typeById = new Map(pickingTypes.map((row) => [row.id, row]))
        const placeById = new Map(locations.map((row) => [row.id, row]))
        return {
          href: url.href,
          rows: figures.todo.map((row) => {
            const type = typeById.get(row.pickingTypeId)
            return {
              ...row,
              operationType: type?.name ?? '—',
              kind: type?.code ?? '',
              source: placeById.get(row.locationId)?.name ?? '—',
              destination: placeById.get(row.locationDestId)?.name ?? '—',
              scheduledDate: dateTimeLabel(row.scheduledDate, _.locale, timeZone),
              status: transferStatus(row.state, reservesStock(type)),
              href: transferHref(url, String(row.id)),
            }
          }),
          tiles: figures.tiles.map((tile) => ({
            ...tile,
            value: tile.id === 'value' ? money(String(tile.value)) : String(tile.value),
            href: tile.href ? here(tile.href) : null,
          })),
          warehouses: figures.warehouses.map((row) => ({
            ...row,
            value: row.value === null ? null : money(row.value),
            href: here(`/admin/stock/inventory?warehouse=${encodeURIComponent(row.id)}`),
          })),
          warehouseChoices: [
            { id: '', name: _('stock_backend.overview.allWarehouses'), href: here(OVERVIEW_PATH) },
            ...warehouses.map((row) => ({
              id: String(row.id),
              name: String(row.name),
              href: here(`${OVERVIEW_PATH}?warehouse=${encodeURIComponent(String(row.id))}`),
            })),
          ].map((choice) => ({ ...choice, active: choice.id === warehouseId })),
          showValue: values !== null,
          cycles: cycles
            .filter((row) => !warehouseId || String(row.warehouseId) === warehouseId)
            .map((row) => ({
              ...row,
              href: row.countingId
                ? recordModalHref(url, { kind: 'stock.countSession', id: String(row.countingId) })
                : recordModalHref(url, { kind: 'stock.warehouse', id: String(row.warehouseId) }),
            })),
          createHref: (await may('stock.createPicking')) ? transferHref(url, null) : null,
        }
      },
    })
  }

export const overviewRoutes = { [OVERVIEW_PATH]: overview }
