import {
  type ConfigurationRecord,
  configurationModal,
  formChecked,
  formOptional,
  formText,
} from '../../components/configuration-modal.tsx'
import { lineDialog, TermLines } from './components/term-lines.tsx'
import { termForm, termLineForm } from './form.ts'
import { TERM_KIND, TERMS_PATH } from './paths.ts'

/**
 * The id of the milestone an open dialog adds. A save whose answer was lost is sent again from the
 * same dialog, so it names the same milestone; opening the dialog again names another.
 */
const newLineIds = new WeakMap<object, string>()
const newLineId = (dialog: object): string => {
  const held = newLineIds.get(dialog) ?? crypto.randomUUID()
  newLineIds.set(dialog, held)
  return held
}

export const termRecord: ConfigurationRecord = {
  kind: TERM_KIND,
  path: TERMS_PATH,
  words: { create: 'term.create.title', edit: 'term.edit.title' },
  fields: [
    { name: 'name', required: true },
    { name: 'active', type: 'checkbox', help: 'field.activeHint' },
    { name: 'note', type: 'textarea' },
  ],
  form: termForm,
  save: 'account.savePaymentTerm',
  input: (form) => ({
    name: formText(form, 'name'),
    ...formOptional(form, 'note'),
    active: formChecked(form, 'active'),
  }),
  // A new term still needs its milestones, so it opens on them.
  afterCreate: 'open',
  below: (c) => (c.creating ? null : <TermLines c={c} />),
  dialogs: { line: lineDialog },
  commands: {
    line: {
      fn: 'account.savePaymentTermLine',
      form: termLineForm,
      input: (form, c) => ({
        id: c.dialog!.params.id || newLineId(c.dialog!),
        paymentId: c.data.id,
        value: formText(form, 'value'),
        valueAmount: formText(form, 'valueAmount'),
        delayType: formText(form, 'delayType'),
        nbDays: formText(form, 'nbDays'),
        daysNextMonth: formText(form, 'daysNextMonth') ? Number(formText(form, 'daysNextMonth')) : null,
        sequence: formText(form, 'sequence'),
      }),
      after: { dialog: null },
    },
  },
}

export const termModal = configurationModal(termRecord)
