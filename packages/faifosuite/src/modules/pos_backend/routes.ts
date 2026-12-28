import { commandRoute } from './commands.ts'
import {
  COMMAND_PATH,
  CONFIGS_PATH,
  METHODS_PATH,
  ORDERS_PATH,
  OVERVIEW_PATH,
  registerPath,
  SESSIONS_PATH,
} from './navigation.ts'
import { configurationCreate } from './screens/configuration-create/routes.ts'
import { configurationsList } from './screens/configurations/list.ts'
import { orderContextRoute, orderRoute } from './screens/order/routes.ts'
import { ordersList } from './screens/orders/list.ts'
import { overviewRoute } from './screens/overview/routes.ts'
import { methodCreate } from './screens/payment-method-create/routes.ts'
import { methodLink } from './screens/payment-method-link/routes.ts'
import { paymentMethodsList } from './screens/payment-methods/list.ts'
import { registerContextRoute, registerRoute } from './screens/register/routes.ts'
import { sessionCreate } from './screens/session-create/routes.ts'
import { sessionContextRoute, sessionRoute } from './screens/session/routes.ts'
import { sessionsList } from './screens/sessions/list.ts'
import { listReadRoute, listRoute } from './shared/list.ts'

export const routes = {
  [OVERVIEW_PATH]: overviewRoute,
  [COMMAND_PATH]: commandRoute,
  [ORDERS_PATH]: listRoute(ordersList),
  [`${ORDERS_PATH}/read`]: listReadRoute(ordersList),
  [`${ORDERS_PATH}/{id}`]: orderRoute,
  [`${ORDERS_PATH}/{id}/context`]: orderContextRoute,
  [SESSIONS_PATH]: listRoute(sessionsList),
  [`${SESSIONS_PATH}/read`]: listReadRoute(sessionsList),
  [`${SESSIONS_PATH}/new`]: sessionCreate.page,
  [`${SESSIONS_PATH}/new/context`]: sessionCreate.context,
  [`${SESSIONS_PATH}/{id}`]: sessionRoute,
  [`${SESSIONS_PATH}/{id}/context`]: sessionContextRoute,
  [registerPath('{id}')]: registerRoute,
  [`${registerPath('{id}')}/context`]: registerContextRoute,
  [CONFIGS_PATH]: listRoute(configurationsList),
  [`${CONFIGS_PATH}/read`]: listReadRoute(configurationsList),
  [`${CONFIGS_PATH}/new`]: configurationCreate.page,
  [`${CONFIGS_PATH}/new/context`]: configurationCreate.context,
  [METHODS_PATH]: listRoute(paymentMethodsList),
  [`${METHODS_PATH}/read`]: listReadRoute(paymentMethodsList),
  [`${METHODS_PATH}/new`]: methodCreate.page,
  [`${METHODS_PATH}/new/context`]: methodCreate.context,
  [`${METHODS_PATH}/link`]: methodLink.page,
  [`${METHODS_PATH}/link/context`]: methodLink.context,
}
