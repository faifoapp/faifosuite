import { defineModule } from '@faifoapp/ketjs'
import { islands } from './islands.ts'
import { messages } from './messages.ts'
import { routes } from './routes.ts'
import { clientPageBehaviors } from '../../ui/client-bundles.ts'
import { clients } from './clients.ts'

export default defineModule({
  name: 'activity_backend',
  version: '0.1.0',
  depends: ['activity', 'backend', 'mail_backend'],
  title: 'Hoạt động trong quản trị',
  summary: 'Danh sách việc cần làm, hạn xử lý và thao tác trên từng bản ghi.',
  category: 'Năng suất',
  assets: new URL('../../ui/client/', import.meta.url),
  styles: ['activity.css'],
  behaviors: {
    ...clientPageBehaviors(clients.pages),
  },
  islands,
  routes,
  menus: {
    'mail.activity': {
      parent: 'mail',
      label: 'activity_backend.title',
      path: '/admin/activities',
      sequence: 20,
      needs: 'activity.searchMine',
    },
  },
  fills: {
    'backend:runtime': '{% island "activity.mine-modal" %}',
    // Only for whoever may read their activities: the count would be refused, and the link with it.
    'backend:sidebar.foot': `{% if may.activity.countDue %}{% island "activity.indicator" %}{% endif %}`,
  },
  messages,
})

export { islands } from './islands.ts'
