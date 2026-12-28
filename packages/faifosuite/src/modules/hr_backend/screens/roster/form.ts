// Reopening a published week asks why, and the reason is kept with it.
import { defineFormSchema } from '@faifoapp/ketjs-view'

export const rosterReopenForm = defineFormSchema({
  fields: { reason: { type: 'text', required: true, trim: true } },
})
