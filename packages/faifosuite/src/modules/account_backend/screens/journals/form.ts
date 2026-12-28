import { defineFormSchema } from '@faifoapp/ketjs-view'

/** The journal form; `account.saveJournal` also requires a liquidity account of a bank or cash journal. */
export const journalForm = defineFormSchema({
  fields: {
    code: { type: 'text', required: true, pattern: /^[A-Za-z0-9]+$/ },
    name: { type: 'text', required: true },
    type: { type: 'text', required: true },
  },
})
