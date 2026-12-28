import { defineFormSchema } from '@faifoapp/ketjs-view'

const optionalText = { type: 'text', empty: 'keep', trim: false } as const

/** `active` and the criteria grid pass through: a checkbox and the grid's own changes. */
export const qualityTemplateForm = defineFormSchema({
  fields: { name: { ...optionalText, required: true }, productId: optionalText },
})
