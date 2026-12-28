import { configurationModal, formText } from '../../components/configuration-modal.tsx'
import { entryForm } from './form.ts'
import { ENTRIES_PATH, ENTRY_KIND } from './paths.ts'

/**
 * A new entry is empty, so the only useful next step is its own page, where the lines go. The id
 * comes with the form: sending it again after an unknown result finds the same entry.
 */
export const entryModal = configurationModal({
  kind: ENTRY_KIND,
  path: ENTRIES_PATH,
  words: { create: 'entry.create.title', edit: 'entry.create.title' },
  fields: [
    { name: 'journalId', type: 'select', required: true, help: 'entry.create.hint', full: true },
    { name: 'date', type: 'date' },
    { name: 'ref' },
    { name: 'partnerId', type: 'relation', full: true },
  ],
  form: entryForm,
  save: 'account.createMove',
  input: (form) => {
    const date = formText(form, 'date')
    const ref = formText(form, 'ref')
    const partnerId = formText(form, 'partnerId')
    return {
      journalId: formText(form, 'journalId'),
      moveType: 'entry',
      ...(date ? { date, accountingDate: date, documentDate: date } : {}),
      ...(ref ? { ref } : {}),
      ...(partnerId ? { partnerId } : {}),
    }
  },
  opens: (id) => `${ENTRIES_PATH}/${encodeURIComponent(id)}`,
})
