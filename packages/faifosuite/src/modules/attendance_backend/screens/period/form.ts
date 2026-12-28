// Reopening a closed month asks why, and the reason is kept with it.
import { defineFormSchema } from '@faifoapp/ketjs-view'

export const periodReopenForm = defineFormSchema({
  fields: { reason: { type: 'text', required: true, trim: true } },
})
