import {
  configurationModal,
  formChecked,
  formText,
  heldVersion,
} from '../../components/configuration-modal.tsx'
import { accountForm } from './form.ts'
import { ACCOUNT_KIND, ACCOUNTS_PATH } from './paths.ts'

export const accountModal = configurationModal({
  kind: ACCOUNT_KIND,
  path: ACCOUNTS_PATH,
  words: { create: 'account.create.title', edit: 'account.edit.title' },
  fields: [
    { name: 'code', required: true },
    { name: 'name', required: true },
    { name: 'accountType', type: 'select', required: true, full: true },
    { name: 'reconcile', type: 'checkbox' },
    { name: 'active', type: 'checkbox', help: 'field.activeHint' },
  ],
  form: accountForm,
  save: 'account.saveAccount',
  versionField: 'expectedRevision',
  input: (form, c) => ({
    code: formText(form, 'code'),
    name: formText(form, 'name'),
    accountType: formText(form, 'accountType'),
    reconcile: formChecked(form, 'reconcile'),
    active: formChecked(form, 'active'),
    ...heldVersion(c),
  }),
})
