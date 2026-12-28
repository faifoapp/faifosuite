import { screenIsland, type ScreenProps, type ScreenValue } from '../../../../ui/client/screen-island.tsx'
import { localeQuery } from '../../../backend/screen-values.ts'
import { purchaseOrderHref, purchaseOrderList } from '../../order-navigation.ts'
import { purchaseOverviewBody, type PurchaseOverviewOrder } from './components/body.tsx'

export type PurchaseOverviewAnswer = ScreenValue & {
  orders: PurchaseOverviewOrder[]
  pickingTypes: number
  vendors: number
}

export type PurchaseOverviewProps = ScreenProps & { initial: PurchaseOverviewAnswer }

export const purchaseOverviewIsland = (props: PurchaseOverviewProps) =>
  screenIsland(props, {
    initial: props.initial,
    marker: 'purchase-overview',
    kinds: ['purchase.order'],
    body: (_, answer) => {
      const page = new URL(props.href, 'http://ket.local')
      return purchaseOverviewBody(_, answer.orders, localeQuery(page), {
        pickingTypes: answer.pickingTypes,
        vendors: answer.vendors,
        rowHref: (row) => purchaseOrderHref(page, purchaseOrderList(row.state), String(row.id), props.href),
      })
    },
  })

export const purchaseOverviewProps = {
  key: 'text',
  lang: 'text',
  source: 'text',
  href: 'text',
  labels: 'json',
  initial: 'json',
} as const
