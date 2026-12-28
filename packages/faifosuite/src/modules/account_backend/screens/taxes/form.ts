import { defineFormSchema } from '@faifoapp/ketjs-view'

/** The tax form; an emptied date is open-ended and goes to the server as null, past the schema. */
export const taxForm = defineFormSchema({
  fields: {
    name: { type: 'text', required: true },
    typeTaxUse: { type: 'text', required: true },
    amountType: { type: 'text', required: true },
    amount: { type: 'decimal', required: true },
    sequence: { type: 'int', required: true },
  },
})
