import type { IslandController } from '@faifoapp/ketjs-view'
import { regroupRedrawnNumbers } from '../../ui/client/inherited-numbers.ts'
import { createRecordPage, createRecordPanel } from '../../ui/client/record-runtime.tsx'
import type { RecordPageIslandProps } from '../../ui/record-islands.tsx'
import { CONFIGS_PATH, METHODS_PATH, ORDERS_PATH, SESSIONS_PATH } from './navigation.ts'
import { configurationDefinition } from './screens/configuration-create/record.tsx'
import { orderDefinition } from './screens/order/record.tsx'
import { methodCreateDefinition } from './screens/payment-method-create/record.tsx'
import { methodLinkDefinition } from './screens/payment-method-link/record.tsx'
import { registerDefinition } from './screens/register/record.tsx'
import { sessionCreateDefinition } from './screens/session-create/record.tsx'
import { sessionDefinition } from './screens/session/record.tsx'
import type { PosRecordIsland } from './shared/islands.ts'

/** The route draws these controllers too (`shared/record-route.tsx`): the browser takes over what it wrote. */
const serverDrawn = true

regroupRedrawnNumbers()

export const posOrderPage = createRecordPage(orderDefinition, {
  path: (id) => `${ORDERS_PATH}/${encodeURIComponent(id)}`,
  serverDrawn,
})
export const posSessionPage = createRecordPage(sessionDefinition, {
  path: (id) => `${SESSIONS_PATH}/${encodeURIComponent(id)}`,
  serverDrawn,
})
export const posRegisterPanel = createRecordPanel(registerDefinition, { serverDrawn })
export const posConfigurationPage = createRecordPage(configurationDefinition, {
  path: () => `${CONFIGS_PATH}/new`,
  serverDrawn,
})
export const posSessionCreatePage = createRecordPage(sessionCreateDefinition, {
  path: () => `${SESSIONS_PATH}/new`,
  serverDrawn,
})
export const posMethodCreatePage = createRecordPage(methodCreateDefinition, {
  path: () => `${METHODS_PATH}/new`,
  serverDrawn,
})
export const posMethodLinkPage = createRecordPage(methodLinkDefinition, {
  path: () => `${METHODS_PATH}/link`,
  serverDrawn,
})

/** The controller of each island, for the route that draws it on the server. */
export const posRecordPages: Record<PosRecordIsland, (props: RecordPageIslandProps) => IslandController> = {
  'pos.order': posOrderPage,
  'pos.session': posSessionPage,
  'pos.register': posRegisterPanel,
  'pos.configuration': posConfigurationPage,
  'pos.session-create': posSessionCreatePage,
  'pos.method-create': posMethodCreatePage,
  'pos.method-link': posMethodLinkPage,
}
