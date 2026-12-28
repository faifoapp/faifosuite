import { ORDERS_PATH } from '../../navigation.ts'
import { recordContextRoute, recordPageRoute, type PosRecordRoute } from '../../shared/record-route.tsx'
import { readOrder } from './read.ts'
import { orderDefinition, type PosOrderData } from './record.tsx'

const order: PosRecordRoute<PosOrderData> = {
  definition: orderDefinition,
  island: 'pos.order',
  guide: 'order',
  active: ORDERS_PATH,
  permission: 'pos.getOrder',
  read: readOrder,
  command: (action) =>
    ['line', 'buyer', 'payment', 'validate', 'cancel', 'refund'].includes(action) ? `order.${action}` : null,
  done: (page) => page.pathname + page.search,
}

export const orderRoute = recordPageRoute(order)
export const orderContextRoute = recordContextRoute(order)
