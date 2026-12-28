import {
  configurationModal,
  formChecked,
  formOptional,
  formText,
  heldVersion,
} from '../../components/configuration-modal.tsx'
import { taxForm } from './form.ts'
import { TAX_KIND, TAXES_PATH } from './paths.ts'

export const taxModal = configurationModal({
  kind: TAX_KIND,
  path: TAXES_PATH,
  words: { create: 'tax.create.title', edit: 'tax.edit.title' },
  fields: [
    { name: 'name', required: true },
    { name: 'description' },
    { name: 'typeTaxUse', type: 'select', required: true },
    { name: 'amountType', type: 'select', required: true },
    { name: 'amount', type: 'decimal', required: true },
    { name: 'accountId', type: 'relation' },
    { name: 'validFrom', type: 'date' },
    { name: 'validTo', type: 'date', help: 'field.validToHint' },
    { name: 'sequence', type: 'number', required: true, help: 'field.sequenceHint' },
    { name: 'includeBaseAmount', type: 'checkbox', help: 'field.includeBaseAmountHint' },
    { name: 'active', type: 'checkbox', help: 'field.activeHint', full: true },
  ],
  form: taxForm,
  save: 'account.saveTax',
  versionField: 'expectedRevision',
  input: (form, c) => ({
    name: formText(form, 'name'),
    ...formOptional(form, 'description', 'accountId', 'validFrom', 'validTo'),
    typeTaxUse: formText(form, 'typeTaxUse'),
    amountType: formText(form, 'amountType'),
    amount: formText(form, 'amount'),
    includeBaseAmount: formChecked(form, 'includeBaseAmount'),
    sequence: formText(form, 'sequence'),
    active: formChecked(form, 'active'),
    ...heldVersion(c),
  }),
})
