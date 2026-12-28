import { defineCommandForm, flag, number, requiredText } from '../shared/command.ts'

export const memberForm = defineCommandForm('member-save', {
  userId: requiredText(),
  capacity: number({ required: true, min: 0 }),
  sequence: number(),
  active: flag(),
})
