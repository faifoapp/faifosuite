import type { Translator } from '@faifoapp/ketjs'
import type { FaifoTableRow } from 'faifo-design'
import { formatMoney } from '../../../../ui/index.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import type { PosList } from '../../shared/list.ts'
import { customerNames } from '../../shared/read.ts'
import { orderListView } from './columns.ts'
import { posOrderListSearch } from './spec.ts'

export const orderRow = (_: Translator, row: AnyRow): FaifoTableRow => ({
  id: String(row.id),
  reference: String(row.posReference),
  customer: String(row.partnerName ?? '—'),
  state: String(row.state),
  total: formatMoney(_, row.amountTotal, row.currency),
})

export const ordersList: PosList = {
  ...orderListView,
  spec: posOrderListSearch,
  permission: 'pos.listOrders',
  view: orderRow,
  rows: async (ctx, url, req) => {
    const orders = (await ctx.call('pos.listOrders', {}, url, req)) as AnyRow[]
    const names = await customerNames(ctx, url, req, orders)
    return orders.map((row) => ({ ...row, partnerName: names.get(String(row.partnerId)) }))
  },
}
