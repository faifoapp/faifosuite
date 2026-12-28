import { defineFormSchema } from '@faifoapp/ketjs-view'

const required = { type: 'text', required: true } as const

export const configurationForm = defineFormSchema({
  fields: {
    name: required,
    warehouseId: required,
    pricelistId: { type: 'text' },
    salesJournalId: required,
    revenueAccountId: required,
    receivableAccountId: required,
    taxAccountId: { type: 'text' },
    maximumDifference: { type: 'decimal', default: '0' },
  },
})
