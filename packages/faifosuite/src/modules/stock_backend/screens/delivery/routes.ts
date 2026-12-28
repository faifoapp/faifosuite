import { recordModalCreateHref } from '../../../../ui/record-islands.tsx'
import { inScope } from '../../../../ui/scope.ts'
import { listPageRoute } from '../page-route.ts'
import { DELIVERY_PAGES } from './page.tsx'
import { deliveryProps } from './props.ts'
import { DELIVERY_READS, deliveryDataRoute } from './read.ts'
import { DELIVERY_PATHS } from './shared.ts'
import type { DeliveryBulk, DeliveryList } from './shared.ts'
import type { Translator } from '@faifoapp/ketjs'

type May = (fn: string) => Promise<boolean>

/** What ticking rows does on a list, for whoever may do it. */
const bulkOf = async (
  _: Translator,
  url: URL,
  list: DeliveryList,
  may: May,
): Promise<DeliveryBulk | null> => {
  if (list === 'dispatch' && (await may('stock.createShipments')))
    return {
      fn: 'stock.createShipments',
      label: _('stock_backend.dispatch.create'),
      done: _('stock_backend.dispatch.created'),
    }
  if (list === 'shipments' && (await may('stock.handOverShipments')))
    return {
      fn: 'stock.handOverShipments',
      confirmHref: inScope(url, `${DELIVERY_PATHS.shipments}/handover`),
      label: _('stock_backend.shipment.handOverSelected'),
      done: _('stock_backend.shipment.handedOver'),
    }
  return null
}

const list = (name: DeliveryList, createHref?: (url: URL, may: May) => Promise<string | null>) => ({
  [DELIVERY_PATHS[name]]: listPageRoute(DELIVERY_PAGES[name], {
    read: DELIVERY_READS[name],
    words: [
      'stock_backend.delivery.',
      'stock_backend.dispatch.',
      'stock_backend.shipment.',
      'stock_backend.statement.',
      'stock_backend.carrier.',
      'stock_backend.action.',
    ],
    props: async (_, url, may) => deliveryProps(_, url, name, await bulkOf(_, url, name, may)),
    ...(createHref ? { createHref } : {}),
  }),
  [`${DELIVERY_PATHS[name]}/data`]: deliveryDataRoute(name),
})

/** K45–K48: the shipping lists. */
export const deliveryRoutes = {
  ...list('dispatch'),
  ...list('shipments'),
  ...list('statements', async (url, may) =>
    (await may('stock.saveDeliveryStatement')) ? inScope(url, `${DELIVERY_PATHS.statements}/new`) : null,
  ),
  ...list('carriers', async (url, may) =>
    (await may('stock.saveCarrier'))
      ? recordModalCreateHref(inScope(url, DELIVERY_PATHS.carriers), { kind: 'stock.carrier' })
      : null,
  ),
}
