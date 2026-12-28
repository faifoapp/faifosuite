import { defineFormSchema } from '@faifoapp/ketjs-view'

/** The account form; `account.saveAccount` checks the code and the type again. */
export const accountForm = defineFormSchema({
  fields: {
    code: { type: 'text', required: true, pattern: /^[A-Za-z0-9.]+$/ },
    name: { type: 'text', required: true },
    accountType: { type: 'text', required: true },
  },
})
