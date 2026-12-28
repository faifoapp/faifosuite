import { defineFormSchema } from '@faifoapp/ketjs-view'

export const createSessionForm = defineFormSchema({
  fields: {
    configId: { type: 'text', required: true },
    userId: { type: 'text', required: true },
    openingCash: { type: 'decimal', default: '0' },
    openingNotes: { type: 'text' },
  },
})
