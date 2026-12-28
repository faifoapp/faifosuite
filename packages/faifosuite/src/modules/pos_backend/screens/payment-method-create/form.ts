import { defineFormSchema } from '@faifoapp/ketjs-view'

/** `isCash` is a checkbox: `1` when ticked and absent otherwise. */
export const createPaymentMethodForm = defineFormSchema({
  fields: {
    name: { type: 'text', required: true },
    journalId: { type: 'text', required: true },
    isCash: { type: 'text' },
  },
})
