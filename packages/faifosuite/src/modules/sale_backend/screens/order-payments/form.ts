import { defineFormSchema } from '@faifoapp/ketjs-view'

const required = { type: 'text', required: true } as const

export const collectPaymentForm = defineFormSchema({
  fields: {
    kind: { type: 'text' },
    basis: { type: 'text' },
    value: { type: 'decimal', required: true, min: 0 },
    method: required,
    date: { type: 'text' },
    reference: { type: 'text' },
    proofAttachmentId: { type: 'text' },
    note: { type: 'text' },
  },
})

export const refundPaymentForm = defineFormSchema({
  fields: {
    sourceId: { type: 'text' },
    amount: { type: 'decimal', required: true, min: 0 },
    method: { type: 'text' },
    reason: required,
  },
})

export const paymentReasonForm = defineFormSchema({ fields: { reason: required } })
