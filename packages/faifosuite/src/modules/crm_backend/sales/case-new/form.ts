import type { FormFieldRule } from '@faifoapp/ketjs-view'
import { day, defineCommandForm, email, number, percent, requiredText, text } from '../shared/command.ts'

const fields: Record<string, FormFieldRule> = {
  name: requiredText(),
  kind: requiredText({ oneOf: ['lead', 'opportunity'] }),
  description: text(),
  partnerId: text(),
  contactName: text(),
  phone: text(),
  email: email(),
  source: text(),
  utmSource: text(),
  utmMedium: text(),
  utmCampaign: text(),
  teamId: text(),
  expectedRevenue: number({ min: 0 }),
  probability: percent(),
  expectedClosing: day(),
}
export const createCaseForm = defineCommandForm('create', fields)
/** A lead taken in from another system names the event it came from, so it is taken in once. */
export const intakeForm = defineCommandForm('intake', { ...fields, externalId: requiredText() })
