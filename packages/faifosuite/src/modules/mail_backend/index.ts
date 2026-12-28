import { defineModule } from '@faifoapp/ketjs'
import { islands } from './islands.ts'
import { messages } from './messages.ts'
import { routes } from './routes.ts'
import { clientPageBehaviors } from '../../ui/client-bundles.ts'
import { clients } from './clients.ts'

export default defineModule({
  name: 'mail_backend',
  version: '0.1.0',
  depends: ['mail', 'backend'],
  title: 'Thảo luận trong quản trị',
  summary: 'Chatter trên bản ghi và hộp thư thông báo.',
  category: 'Năng suất',
  assets: new URL('../../ui/client/', import.meta.url),
  styles: ['mail.css'],
  behaviors: {
    ...clientPageBehaviors(clients.pages),
  },
  islands,
  menus: {
    mail: { label: 'mail_backend.menu.app', icon: 'mail', sequence: 70 },
    // What reached me, what I have to do, then what went out.
    'mail.inbox': {
      parent: 'mail',
      label: 'mail_backend.inbox.title',
      path: '/admin/inbox',
      sequence: 10,
      needs: 'mail.searchInbox',
    },
  },
  routes,
  fills: {
    'backend:runtime': '{% island "mail.notification-modal" %}',
    // Only for whoever may read their inbox: the count would be refused, and the link with it.
    'backend:sidebar.foot': `{% if may.mail.countUnread %}{% island "mail.inbox-indicator" %}{% endif %}`,
  },
  messages,
})

export { islands } from './islands.ts'
