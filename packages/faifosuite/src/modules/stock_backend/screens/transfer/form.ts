import { defineFormSchema } from '@faifoapp/ketjs-view'

const optional = { type: 'text', trim: false } as const
const fields = {
  name: optional,
  pickingTypeId: { type: 'text', required: true },
  locationId: optional,
  locationDestId: optional,
  scheduledDate: optional,
  priority: { type: 'bool' },
} as const

export const transferCreateForm = defineFormSchema({ fields })

export const transferEditForm = defineFormSchema({
  fields: { ...fields, name: { type: 'text', required: true } },
})
