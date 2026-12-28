import { defineFormSchema } from '@faifoapp/ketjs-view'

export const linkPaymentMethodForm = defineFormSchema({
  fields: {
    configId: { type: 'text', required: true },
    paymentMethodId: { type: 'text', required: true },
  },
})
