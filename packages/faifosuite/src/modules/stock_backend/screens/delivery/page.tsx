import { stockListPage } from '../page-view.tsx'
import { DeliveryHelp } from './components/help.tsx'
import { deliveryControls, deliveryFooter, deliveryResults } from './list.tsx'
import { DELIVERY_TITLES, deliveryLock } from './shared.ts'
import type { DeliveryList, DeliveryProps } from './shared.ts'

const deliveryPage = (list: DeliveryList) =>
  stockListPage<DeliveryProps>({
    title: DELIVERY_TITLES[list],
    help: 'stock_backend.delivery.help',
    guide: (lang) => <DeliveryHelp lang={lang} screen={list} />,
    island: 'stock.delivery',
    controls: deliveryControls,
    results: deliveryResults,
    footer: deliveryFooter,
    lock: deliveryLock(list === 'statements' ? 'statement' : 'shipment'),
  })

export const DELIVERY_PAGES = {
  dispatch: deliveryPage('dispatch'),
  shipments: deliveryPage('shipments'),
  statements: deliveryPage('statements'),
  carriers: deliveryPage('carriers'),
} as const
