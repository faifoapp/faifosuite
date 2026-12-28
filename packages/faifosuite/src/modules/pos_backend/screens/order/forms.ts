import { defineFormSchema } from '@faifoapp/ketjs-view'

export const addLineForm = defineFormSchema({
  fields: {
    productId: { type: 'text', required: true },
    qty: { type: 'decimal', default: '1' },
    productUomId: { type: 'text', required: true },
    priceUnit: { type: 'decimal' },
    discount: { type: 'decimal', default: '0' },
    taxId: { type: 'text' },
  },
})

export const buyerForm = defineFormSchema({
  fields: { partnerId: { type: 'text' }, invoiceTo: { type: 'text' } },
})

export const addPaymentForm = defineFormSchema({
  fields: {
    paymentMethodId: { type: 'text', required: true },
    amount: { type: 'decimal', required: true },
    reference: { type: 'text' },
  },
})
