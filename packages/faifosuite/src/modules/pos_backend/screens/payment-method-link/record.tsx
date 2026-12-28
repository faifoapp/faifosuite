import { METHODS_PATH } from '../../navigation.ts'
import { createDefinition } from '../../shared/create-record.tsx'
import { linkPaymentMethodForm } from './form.ts'

export const methodLinkDefinition = createDefinition({
  kind: 'pos.methodLink',
  form: 'pos-method-link',
  path: `${METHODS_PATH}/link`,
  command: 'method.link',
  schema: linkPaymentMethodForm,
  submit: 'pos_backend.action.linkMethod',
  action: 'link',
})
