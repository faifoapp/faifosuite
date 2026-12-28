import { defineFormSchema } from '@faifoapp/ketjs-view'

const optionalText = { type: 'text', empty: 'keep', trim: false } as const
const requiredText = { ...optionalText, required: true, trim: true } as const

/** The fields each command of an operation takes. */
export const workCommandForms = {
  pause: defineFormSchema({ fields: { pauseMinutes: requiredText } }),
  finish: defineFormSchema({
    fields: { actualMinutes: requiredText, loss: optionalText, note: optionalText },
  }),
  output: defineFormSchema({
    fields: { quantity: requiredText, lotName: optionalText, weight: optionalText },
  }),
}
