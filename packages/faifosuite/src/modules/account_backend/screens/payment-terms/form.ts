import { defineFormSchema } from '@faifoapp/ketjs-view'

export const termForm = defineFormSchema({ fields: { name: { type: 'text', required: true } } })

/** One milestone; `account.savePaymentTermLine` also bounds a percentage to 0–100. */
export const termLineForm = defineFormSchema({
  fields: {
    value: { type: 'text', required: true },
    valueAmount: { type: 'decimal', required: true },
    delayType: { type: 'text', required: true },
    nbDays: { type: 'int', required: true, min: 0 },
    sequence: { type: 'int', required: true },
  },
})
