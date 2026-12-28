import { choices } from '../../../backend/screen.ts'
import { METHODS_PATH } from '../../navigation.ts'
import { createRoutes } from '../../shared/create-route.ts'
import { listOf } from '../../shared/read.ts'
import { methodCreateDefinition } from './record.tsx'

export const methodCreate = createRoutes({
  definition: methodCreateDefinition,
  island: 'pos.method-create',
  guide: 'methods',
  list: METHODS_PATH,
  title: 'pos_backend.action.newMethod',
  command: 'method.create',
  permission: 'pos.savePaymentMethod',
  sections: async (ctx, url, req, _) => {
    const journals = await listOf(ctx, url, req, 'account.listJournals')
    return [
      {
        fields: [
          { name: 'name', label: _('pos_backend.field.name'), kind: 'text', required: true },
          {
            name: 'journalId',
            label: _('pos_backend.field.journal'),
            kind: 'relation',
            options: choices(journals.filter((row) => ['cash', 'bank'].includes(String(row.type)))),
            required: true,
          },
          { name: 'isCash', label: _('pos_backend.field.isCash'), kind: 'check' },
        ],
      },
    ]
  },
})
