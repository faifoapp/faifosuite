import { configurationModal, formText } from '../../components/configuration-modal.tsx'
import { closePeriodForm } from './form.ts'
import { CLOSE_PERIOD_KIND, CLOSES_PATH } from './paths.ts'

export const closePeriodModal = configurationModal({
  kind: CLOSE_PERIOD_KIND,
  path: CLOSES_PATH,
  words: { create: 'close.create', edit: 'close.create' },
  fields: [
    {
      name: 'periodKey',
      label: 'close.period',
      help: 'close.createHint',
      placeholder: '2026-08',
      required: true,
      full: true,
    },
    { name: 'dateFrom', type: 'date', required: true },
    { name: 'dateTo', type: 'date', required: true },
  ],
  form: closePeriodForm,
  save: 'account.createClosePeriod',
  input: (form) => ({
    periodKey: formText(form, 'periodKey'),
    dateFrom: formText(form, 'dateFrom'),
    dateTo: formText(form, 'dateTo'),
  }),
})
