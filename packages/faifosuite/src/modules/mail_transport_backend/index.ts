import { defineModule } from '@faifoapp/ketjs'
import { defineRecordModalIsland } from '../../ui/record-islands.tsx'
import { messages } from './messages.ts'
import { routes } from './routes.ts'
import { DELIVERY_KIND } from './screens/outbox/paths.ts'
import { clientPageBehaviors } from '../../ui/client-bundles.ts'
import { clients } from './clients.ts'

export default defineModule({
  name: 'mail_transport_backend',
  version: '0.1.0',
  depends: ['mail_transport', 'backend', 'mail_backend'],
  title: 'Hộp thư đi',
  summary: 'Theo dõi email gửi ra, lỗi gửi và gửi lại.',
  category: 'Năng suất',
  assets: new URL('./client/', import.meta.url),
  behaviors: {
    ...clientPageBehaviors(clients.pages),
  },
  islands: {
    'mail-transport.delivery-modal': defineRecordModalIsland({
      kind: DELIVERY_KIND,
      client: 'outbox-delivery-modal.mjs',
      export: 'deliveryModal',
    }),
  },
  routes,
  menus: {
    'mail.outbox': {
      parent: 'mail',
      label: 'mail_transport_backend.title',
      path: '/admin/outbox',
      sequence: 30,
      needs: 'mail_transport.searchOutbox',
    },
  },
  fills: { 'backend:runtime': '{% island "mail-transport.delivery-modal" %}' },
  messages,
})

export { routes } from './routes.ts'
