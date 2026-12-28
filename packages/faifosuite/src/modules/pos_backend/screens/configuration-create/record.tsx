import { CONFIGS_PATH } from '../../navigation.ts'
import { createDefinition } from '../../shared/create-record.tsx'
import { configurationForm } from './form.ts'

export const configurationDefinition = createDefinition({
  kind: 'pos.configuration',
  form: 'pos-configuration',
  path: `${CONFIGS_PATH}/new`,
  command: 'configuration.create',
  schema: configurationForm,
  submit: 'pos_backend.action.saveConfig',
  size: 'large',
})
