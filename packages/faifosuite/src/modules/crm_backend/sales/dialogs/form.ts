// The commands on one record, each with the fields it accepts.
import type { FormFieldRule } from '@faifoapp/ketjs-view'
import {
  day,
  defineCommandForm,
  email,
  flag,
  moment,
  number,
  percent,
  requiredText,
  text,
} from '../shared/command.ts'

const forecast = {
  expectedRevenue: number({ required: true, min: 0 }),
  probability: percent({ required: true }),
  expectedClosing: day(),
}
export const convertForm = defineCommandForm('convert', { stageId: requiredText(), ...forecast })
export const forecastForm = defineCommandForm('forecast-save', forecast)
export const closeForm = defineCommandForm(
  'close',
  { terminalState: requiredText({ oneOf: ['won', 'lost'] }), lostReasonId: text(), note: text() },
  (values) =>
    values.terminalState === 'lost' && !values.lostReasonId
      ? [{ field: 'lostReasonId', code: 'required', messageKey: 'validation.required', params: {} }]
      : true,
)
export const moveForm = defineCommandForm('move', { stageId: requiredText() })
export const assignForm = defineCommandForm('assign', { teamId: text(), assigneeUserId: text() })
export const reopenForm = defineCommandForm('reopen', { reason: requiredText() })

export const interactionForm = defineCommandForm('interaction', {
  channel: requiredText({ oneOf: ['phone', 'email', 'chat'] }),
  nextAt: moment(),
  summary: requiredText(),
})
export const activityForm = defineCommandForm('activity', {
  summary: requiredText(),
  activityType: requiredText(),
  due: moment({ required: true }),
  assigneeUserId: text(),
})
export const planForm = defineCommandForm('plan', {
  planId: requiredText(),
  start: day(),
  assigneeUserId: text(),
})
export const rescheduleForm = defineCommandForm('reschedule', { due: moment({ required: true }) })
export const cancelActivityForm = defineCommandForm('activity-cancel', { reason: requiredText() })
export const completeActivityForm = defineCommandForm('activity-complete', { feedback: text() })

export const emailForm = defineCommandForm('email', { subject: text(), message: requiredText() })
export const retryEmailForm = defineCommandForm('email-retry', {})

/** How a quote reaches the customer decides what is asked. */
export const sendForms = {
  email: defineCommandForm('quote-send', {
    recipient: email({ required: true }),
    subject: text(),
    message: requiredText(),
  }),
  zalo: defineCommandForm('quote-send', { recipient: requiredText(), message: text() }),
  hand: defineCommandForm('quote-send', {}),
}
export type SendChannel = keyof typeof sendForms

export const maxQuoteLines = 20
const quoteFields: Record<string, FormFieldRule> = {
  lines: {
    type: 'array',
    required: true,
    minItems: 1,
    maxItems: maxQuoteLines,
    items: {
      type: 'object',
      fields: {
        product: requiredText(),
        quantity: number({ required: true, min: 1, max: 10_000 }),
        price: number({ required: true, min: 0, max: 1e12 }),
        discount: percent(),
        tax: percent(),
      },
    },
  },
  expires: day({ required: true }),
}
export const createQuoteForm = defineCommandForm('quote-create', quoteFields)
export const editQuoteForm = defineCommandForm('quote-edit', quoteFields)
export const acceptQuoteForm = defineCommandForm('quote-accept', {})
export const attachQuoteForm = defineCommandForm('quote-attach', {})

export const mergeForm = defineCommandForm(
  'merge',
  { keepContact: requiredText({ oneOf: ['target', 'source'] }), sameNeed: flag() },
  (values) =>
    values.sameNeed === true
      ? true
      : [{ field: 'sameNeed', code: 'required', messageKey: 'validation.required', params: {} }],
)
