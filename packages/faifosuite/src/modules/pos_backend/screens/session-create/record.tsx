import { SESSIONS_PATH } from '../../navigation.ts'
import { createDefinition } from '../../shared/create-record.tsx'
import { createSessionForm } from './form.ts'

export const sessionCreateDefinition = createDefinition({
  kind: 'pos.sessionCreate',
  form: 'pos-session-create',
  path: `${SESSIONS_PATH}/new`,
  command: 'session.create',
  schema: createSessionForm,
  submit: 'pos_backend.action.createSession',
})
