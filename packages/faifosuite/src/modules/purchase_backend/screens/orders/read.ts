import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { ROW_LIST_PAGE_SIZE } from '../../../backend/row-list.ts'
import { rowListQueryAnswer, rowListTarget } from '../../../backend/row-list-read.ts'
import { purchaseListPath, type PurchaseOrderList } from '../../order-navigation.ts'
import { purchaseOrderListSearch, rfqListSearch } from '../../search.ts'
import { labelOf } from '../shared.tsx'
import { orderListRow, orderSearchOptions } from './props.ts'

/** A purchasing state or status in the reader's language; the value stays data. */
export const purchaseGroupLabel = (_: Translator, key: string, value: unknown): string => {
  const raw = value == null ? '' : String(value)
  if (!raw) return _('backend.chrome.groupEmpty')
  return key === 'state' || key === 'invoiceStatus' ? labelOf(_, key, raw) : raw
}

/**
 * The document states each list holds: requests until they are confirmed, orders after. A cancelled
 * document is in the orders list, under its own filter.
 */
const STATES = { rfqs: ['draft', 'sent', 'to approve'], orders: ['purchase'] } as const

/** One page of the requests or the orders for the islands. */
export const purchaseListAnswer = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  target: URL,
  list: PurchaseOrderList,
) => {
  const _ = ctx.translate(ctx.localeOf(url, req))
  return rowListQueryAnswer(ctx, url, req, {
    spec: list === 'rfqs' ? rfqListSearch : purchaseOrderListSearch,
    target,
    listFunction: 'purchase.listOrders',
    listArgs: { states: [...STATES[list]] },
    groupPageSize: ROW_LIST_PAGE_SIZE,
    // The list shows an order's date as the calendar day it is stored under.
    timezone: 'UTC',
    search: orderSearchOptions(_, list),
    groupLabel: (key, value) => purchaseGroupLabel(_, key, value),
    view: (row) => orderListRow(_, row),
  })
}

/** Answered to whoever may open the list. */
export const purchaseListRead = (list: PurchaseOrderList) =>
  rowListReadRoute(async (ctx, url, req, href) => {
    if (!(await ctx.allows('purchase.listOrders', url, req))) return null
    const target = rowListTarget(url, href, purchaseListPath(list))
    if (!target) return undefined
    return purchaseListAnswer(ctx, url, req, target, list)
  })
