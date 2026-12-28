import { defineFormSchema } from '@faifoapp/ketjs-view'

const optionalText = { type: 'text', empty: 'keep', trim: false } as const
const requiredText = { ...optionalText, required: true } as const

export const workCenterForm = defineFormSchema({
  fields: {
    code: requiredText,
    name: requiredText,
    skill: optionalText,
    capacity: requiredText,
    timeEfficiency: requiredText,
    costPerHour: optionalText,
  },
})
