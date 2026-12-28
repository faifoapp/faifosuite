import { defineFormSchema } from '@faifoapp/ketjs-view'

/** Who hands the parcels over and the cash received; the grid's rows are read on their own. */
export const handoverForm = defineFormSchema({
  fields: {
    receiptId: { type: 'text', required: true },
    handedBy: { type: 'text', required: true, maxLength: 200 },
    amount: { type: 'text', required: true },
    reason: { type: 'text', nullable: true },
  },
  unknown: 'drop',
})
