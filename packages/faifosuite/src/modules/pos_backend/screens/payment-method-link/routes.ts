import { choices } from '../../../backend/screen.ts'
import { METHODS_PATH } from '../../navigation.ts'
import { createRoutes } from '../../shared/create-route.ts'
import { listOf } from '../../shared/read.ts'
import { methodLinkDefinition } from './record.tsx'

export const methodLink = createRoutes({
  definition: methodLinkDefinition,
  island: 'pos.method-link',
  guide: 'methods',
  list: METHODS_PATH,
  title: 'pos_backend.action.linkMethod',
  command: 'method.link',
  permission: 'pos.linkPaymentMethod',
  sections: async (ctx, url, req, _) => {
    const [configs, methods] = await Promise.all([
      listOf(ctx, url, req, 'pos.listConfigs'),
      listOf(ctx, url, req, 'pos.listPaymentMethods'),
    ])
    return [
      {
        fields: [
          {
            name: 'configId',
            label: _('pos_backend.field.config'),
            kind: 'choice',
            options: choices(configs),
            required: true,
          },
          {
            name: 'paymentMethodId',
            label: _('pos_backend.field.paymentMethod'),
            kind: 'choice',
            options: choices(methods),
            required: true,
          },
        ],
      },
    ]
  },
})
