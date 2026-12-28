import { DeliveryHelp } from '../delivery/components/help.tsx'
import { DELIVERY_TITLES, deliveryLock } from '../delivery/shared.ts'
import { stockRecordPageView } from '../page-view.tsx'

/** The page of one shipment. Its guide sits in the content slot, as on a transfer's page. */
export const shipmentPageView = stockRecordPageView({
  help: 'stock_backend.delivery.help',
  guide: (lang) => <DeliveryHelp lang={lang} screen="shipment" />,
  locked: { page: DELIVERY_TITLES.shipments, ...deliveryLock('shipment') },
})
