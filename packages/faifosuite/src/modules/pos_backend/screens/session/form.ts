import { defineFormSchema } from '@faifoapp/ketjs-view'

export const closeSessionForm = defineFormSchema({
  fields: {
    closingCash: { type: 'decimal', required: true },
    varianceReason: { type: 'text' },
    closingNotes: { type: 'text' },
  },
})
