import type { Translator } from '@faifoapp/ketjs'
import type { Frame } from '../../../../ui/page-kit.ts'
import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'
import { listScreen } from '../components/list-screen.tsx'
import { ProductionOrderListHelp } from '../order/help.tsx'

export type OrdersPageData = {
  list: RowListProps
  /** Only for a reader who may plan an order: sales reads the list without it (Q20). */
  createHref: string | null
}

/** List-only production-order surface. Creation belongs to `/admin/manufacturing/new`. */
export const ordersPageView = (_: Translator, frame: Frame, data: OrdersPageData) =>
  listScreen(_, frame, {
    title: _('manufacturing_backend.orders.title'),
    list: data.list,
    create: { label: _('manufacturing_backend.orders.create'), href: data.createHref },
    help: <ProductionOrderListHelp lang={_.locale === 'en' ? 'en' : 'vi'} />,
  })
