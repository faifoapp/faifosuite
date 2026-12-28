import { choices } from '../../../backend/screen.ts'
import { SESSIONS_PATH } from '../../navigation.ts'
import { createRoutes } from '../../shared/create-route.ts'
import { listOf } from '../../shared/read.ts'
import { sessionCreateDefinition } from './record.tsx'

export const sessionCreate = createRoutes({
  definition: sessionCreateDefinition,
  island: 'pos.session-create',
  guide: 'session',
  list: SESSIONS_PATH,
  title: 'pos_backend.action.createSession',
  command: 'session.create',
  permission: 'pos.createSession',
  sections: async (ctx, url, req, _) => {
    const [configs, users] = await Promise.all([
      listOf(ctx, url, req, 'pos.listConfigs'),
      listOf(ctx, url, req, 'user.listUsers'),
    ])
    const field = (name: string) => _(`pos_backend.field.${name}`)
    return [
      {
        fields: [
          {
            name: 'configId',
            label: field('config'),
            kind: 'choice',
            options: choices(configs),
            required: true,
          },
          { name: 'userId', label: field('user'), kind: 'relation', options: choices(users), required: true },
          { name: 'openingCash', label: field('openingCash'), kind: 'amount', value: '0' },
          { name: 'openingNotes', label: field('openingNotes'), kind: 'notes' },
        ],
      },
    ]
  },
})
