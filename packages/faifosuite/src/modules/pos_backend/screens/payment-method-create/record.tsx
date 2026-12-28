import { METHODS_PATH } from '../../navigation.ts'
import { createDefinition } from '../../shared/create-record.tsx'
import { createPaymentMethodForm } from './form.ts'

export const methodCreateDefinition = createDefinition({
  kind: 'pos.methodCreate',
  form: 'pos-method-create',
  path: `${METHODS_PATH}/new`,
  command: 'method.create',
  schema: createPaymentMethodForm,
  submit: 'pos_backend.action.saveMethod',
})
