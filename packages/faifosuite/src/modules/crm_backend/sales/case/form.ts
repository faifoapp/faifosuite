import { defineCommandForm, email, many, requiredText, text } from '../shared/command.ts'

export const noteForm = defineCommandForm('note', { message: requiredText() })
export const saveCaseForm = defineCommandForm('save', {
  name: requiredText(),
  contactName: text(),
  phone: text(),
  email: email(),
  priority: requiredText({ oneOf: ['0', '1', '2', '3'] }),
  tagIds: many(),
  description: text(),
})
