import { defineFormSchema } from '@faifoapp/ketjs-view'

/** A pricelist's own fields, checked the same way when it is created and when its page is saved. */
export const pricelistForm = defineFormSchema({
  fields: {
    name: { type: 'text', required: true },
    sequence: { type: 'int', default: 16 },
  },
  unknown: 'drop',
})
