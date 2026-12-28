import type { ServeContext } from '@faifoapp/ketjs'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListAnswer, rowListTarget } from '../../../backend/row-list-read.ts'
import { timezoneOf } from '../../../backend/screen.ts'
import type { AnyRow, Req } from '../../../backend/screen.ts'
import { reservesStock } from '../../../stock/reservation-policy.ts'
import { scheduledCell } from '../../scheduled.ts'
import { transferListSearch } from '../../search.ts'
import { transferStatus } from '../../transfer-status.ts'
import { dateTimeLabel, readNamed, stockGroupLabel, stockSearchFunctions } from '../page-route.ts'
import { TRANSFERS_PATH } from './paths.ts'
import { sameScope } from '../../../../ui/scope.ts'

/**
 * Where a transfer sits in the warehouse's work (K18): ready, then waiting for goods, then drafts,
 * each by scheduled date, then the closed ones newest first.
 */
const TRANSFER_QUEUE_RANK: Record<string, number> = {
  assigned: 0,
  waiting: 1,
  confirmed: 1,
  partially_available: 1,
  draft: 2,
}
const transferQueueOrder = (row: AnyRow): number => {
  const time = (value: unknown) => {
    const ms = Date.parse(String(value ?? ''))
    return Number.isNaN(ms) ? 0 : ms
  }
  const rank = TRANSFER_QUEUE_RANK[String(row.state)]
  return rank === undefined
    ? 3e13 + (1e13 - time(row.dateDone ?? row.scheduledDate))
    : rank * 1e13 + time(row.scheduledDate)
}

export const transferListAnswer = async (ctx: ServeContext, url: URL, req: Req, target: URL) => {
  const lang = ctx.localeOf(url, req)
  const _ = ctx.translate(lang)
  const [pickings, warehouses, locations, pickingTypes, timeZone] = await Promise.all([
    ctx.call('stock.listPickings', {}, url, req) as Promise<AnyRow[]>,
    readNamed(ctx, url, req, 'stock.listWarehouses'),
    readNamed(ctx, url, req, 'stock.listLocations'),
    readNamed(ctx, url, req, 'stock.listPickingTypes'),
    timezoneOf(ctx, url, req),
  ])
  const locationsById = new Map(locations.map((row) => [String(row.id), String(row.name)]))
  const pickingTypesById = new Map(pickingTypes.map((row) => [String(row.id), String(row.name)]))
  // Counts, adjustments and scrap post through operation types of their own that the stock
  // module creates as `internal`; they are not transfers anyone works through (K21).
  const pickingTypesByIdRow = new Map(pickingTypes.map((row) => [String(row.id), row]))
  const pickingTypeCode = new Map(
    pickingTypes.map((row) => [
      String(row.id),
      /:(adjustment|count|scrap)$/.test(String(row.id)) ? 'adjustment' : String(row.code),
    ]),
  )
  // K51: the warehouse a transfer belongs to, by its operation type, so the overview narrows to it.
  const warehouseNameById = new Map(warehouses.map((row) => [String(row.id), String(row.name)]))
  const warehouseByType = new Map(
    pickingTypes.map((row) => [String(row.id), warehouseNameById.get(String(row.warehouseId)) ?? '']),
  )
  return rowListAnswer(ctx, url, req, {
    spec: transferListSearch,
    target,
    rows: pickings.map((row) => {
      // K18: the list reads and filters by the five statuses of the plan.
      const state = transferStatus(
        row.state,
        reservesStock(pickingTypesByIdRow.get(String(row.pickingTypeId))),
      )
      return {
        id: String(row.id),
        name: String(row.name),
        operationType: pickingTypesById.get(String(row.pickingTypeId)) ?? String(row.pickingTypeId),
        kind: pickingTypeCode.get(String(row.pickingTypeId)) ?? '',
        warehouse: warehouseByType.get(String(row.pickingTypeId)) ?? '',
        source: locationsById.get(String(row.locationId)) ?? String(row.locationId),
        destination: locationsById.get(String(row.locationDestId)) ?? String(row.locationDestId),
        scheduledDate: dateTimeLabel(row.scheduledDate, lang, timeZone),
        queue: transferQueueOrder({ ...row, state }),
        state,
        priorityLabel: row.priority === true ? 'marked' : '',
      }
    }),
    search: {
      name: 'stock-transfer-filter',
      bodyId: 'stock-transfer-list',
      functions: stockSearchFunctions,
      labels: { searchPlaceholder: _('stock_backend.transfers') },
    },
    groupLabel: (key, value) => stockGroupLabel(_, key, value),
    view: (row) => ({ ...row, scheduledLabel: scheduledCell(_, row.kind, row.scheduledDate) }),
  })
}

/** The list's rows for its islands; `null` for a reader who may not list transfers. */
export const transferListRead = rowListReadRoute(async (ctx, url, req, href) => {
  if (!(await ctx.allows('stock.listPickings', url, req))) return null
  const target = rowListTarget(url, href, TRANSFERS_PATH)
  if (!target || !sameScope(target, url)) return undefined
  return transferListAnswer(ctx, url, req, target)
})
