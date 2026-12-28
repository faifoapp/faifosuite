import { defineModule } from '@faifoapp/ketjs'
import { messages } from './messages.ts'
import { CONFIGS_PATH, METHODS_PATH, ORDERS_PATH, OVERVIEW_PATH, SESSIONS_PATH } from './navigation.ts'
import { routes } from './routes.ts'
import { searchFilterFunctions } from './search-functions.ts'
import { posRecordIslands } from './shared/islands.ts'
import { clientPageBehaviors } from '../../ui/client-bundles.ts'
import { clients } from './clients.ts'

export default defineModule({
  name: 'pos_backend',
  assets: new URL('./client/', import.meta.url),
  islands: posRecordIslands,
  behaviors: {
    ...clientPageBehaviors(clients.pages),
  },
  version: '0.1.0',
  depends: ['pos', 'backend'],
  joints: { 'order.loyalty': { props: { orderId: 'id', locale: 'text?' } } },
  title: 'Điểm bán hàng trong quản trị',
  summary: 'Ca bán hàng, thanh toán, tồn kho và kế toán bán lẻ.',
  category: 'Hệ thống',
  functions: searchFilterFunctions,
  menus: {
    pos: { label: 'menu.app', icon: 'store', sequence: 23 },
    'pos.dashboard': {
      parent: 'pos',
      label: 'menu.dashboard',
      path: OVERVIEW_PATH,
      sequence: 1,
      needs: 'pos.listOrders',
    },
    'pos.orders': {
      parent: 'pos',
      label: 'menu.orders',
      path: ORDERS_PATH,
      needs: 'pos.listOrders',
      sequence: 1010,
    },
    'pos.sessions': {
      parent: 'pos',
      label: 'menu.sessions',
      path: SESSIONS_PATH,
      needs: 'pos.listSessions',
      sequence: 1020,
    },
    'pos.configGroup': { parent: 'pos', label: 'menu.configGroup', sequence: 2000 },
    'pos.configs': {
      parent: 'pos.configGroup',
      label: 'menu.configs',
      path: CONFIGS_PATH,
      needs: 'pos.listConfigs',
      sequence: 10,
    },
    'pos.methods': {
      parent: 'pos.configGroup',
      label: 'menu.methods',
      path: METHODS_PATH,
      needs: 'pos.listPaymentMethods',
      sequence: 20,
    },
  },
  routes,
  messages,
})
