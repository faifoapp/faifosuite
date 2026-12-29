import { defineModule } from '@faifoapp/ketjs'
import { defineRecordModalIsland } from '../../ui/record-islands.tsx'
import { menus } from './menus.ts'
import { messages } from './messages.ts'
import { routes } from './routes.ts'
import { IDENTITY_KIND } from './screens/identities/paths.ts'
import { PROVIDER_KIND } from './screens/providers/paths.ts'
import { searchFilterFunctions } from './search-functions.ts'
import { clientPageBehaviors } from '../../ui/client-bundles.ts'
import { clients } from './clients.ts'

export default defineModule({
  name: 'oauth_backend',
  version: '0.1.0',
  depends: ['oauth', 'backend', 'user_backend'],
  title: 'OAuth trong quản trị',
  summary: 'Cấu hình đăng nhập OIDC và quản lý danh tính đã liên kết.',
  category: 'Hệ thống',
  assets: new URL('./client/', import.meta.url),
  behaviors: {
    ...clientPageBehaviors(clients.pages),
  },
  islands: {
    'oauth.provider-modal': defineRecordModalIsland({
      kind: PROVIDER_KIND,
      client: 'oauth-provider-modal.mjs',
      export: 'providerModal',
    }),
    'oauth.identity-modal': defineRecordModalIsland({
      kind: IDENTITY_KIND,
      client: 'oauth-identity-modal.mjs',
      export: 'identityModal',
    }),
  },
  routes,
  functions: searchFilterFunctions,
  menus,
  messages,
  fills: {
    'backend:runtime': '{% island "oauth.provider-modal" %}{% island "oauth.identity-modal" %}',
    'user_backend:user.external-identities': `<a data-ui="action" class="fd-action" data-variant="secondary" data-size="default" href="/admin/oauth/identities?user={{ userId }}">{{ 'oauth_backend.action.viewIdentities' | _ }}</a>`,
    'user_backend:profile.external-identities': `<a data-ui="action" class="fd-action" data-variant="secondary" data-size="default" href="/admin/oauth/link">{{ 'oauth_backend.link.action' | _ }}</a>`,
  },
})
