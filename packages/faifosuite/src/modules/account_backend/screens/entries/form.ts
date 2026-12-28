import { defineFormSchema } from '@faifoapp/ketjs-view'

/** The head of a manual entry; its debit and credit lines are added on its own page. */
export const entryForm = defineFormSchema({
  fields: { journalId: { type: 'text', required: true }, date: { type: 'date' } },
})
