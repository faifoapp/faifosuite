import {
  configurationModal,
  formChecked,
  formOptional,
  formText,
  heldVersion,
} from '../../components/configuration-modal.tsx'
import { journalForm } from './form.ts'
import { JOURNAL_KIND, JOURNALS_PATH } from './paths.ts'

export const journalModal = configurationModal({
  kind: JOURNAL_KIND,
  path: JOURNALS_PATH,
  words: { create: 'journal.create.title', edit: 'journal.edit.title' },
  fields: [
    { name: 'code', required: true },
    { name: 'name', required: true },
    { name: 'type', type: 'select', required: true },
    { name: 'defaultAccountId', type: 'relation' },
    { name: 'active', type: 'checkbox', help: 'field.activeHint', full: true },
  ],
  form: journalForm,
  save: 'account.saveJournal',
  versionField: 'expectedRevision',
  input: (form, c) => ({
    code: formText(form, 'code'),
    name: formText(form, 'name'),
    type: formText(form, 'type'),
    ...formOptional(form, 'defaultAccountId'),
    active: formChecked(form, 'active'),
    ...heldVersion(c),
  }),
})
