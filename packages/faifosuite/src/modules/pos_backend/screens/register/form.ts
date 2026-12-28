import { defineFormSchema } from '@faifoapp/ketjs-view'

export const createOrderForm = defineFormSchema({
  fields: { partnerId: { type: 'text' }, invoiceTo: { type: 'text' } },
})
