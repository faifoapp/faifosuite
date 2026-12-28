// One command saves every configuration group; each group has its own fields.
import type { FormFieldRule } from '@faifoapp/ketjs-view'
import { defineCommandForm, flag, number, percent, requiredText, text } from '../shared/command.ts'
import type { SettingsGroup } from '../shared/types.ts'

const group = (fields: Record<string, FormFieldRule> = {}) =>
  defineCommandForm('config-save', { name: requiredText(), active: flag(), ...fields })

export const groupForms: Record<SettingsGroup, ReturnType<typeof group>> = {
  teams: group({ code: requiredText(), leaderUserId: text(), assignmentMode: requiredText() }),
  stages: group({
    code: requiredText(),
    sequence: number(),
    probability: percent(),
    staleDays: number({ min: 0 }),
    terminalState: requiredText({ oneOf: ['open', 'won', 'lost'] }),
    allowedKinds: requiredText({ oneOf: ['lead', 'both', 'opportunity'] }),
    teamId: text(),
    fold: flag(),
  }),
  lostReasons: group({ sequence: number(), requiresNote: flag() }),
  tags: group(),
  scoreRules: group({
    field: requiredText(),
    operator: requiredText({ oneOf: ['present', 'eq', 'contains', 'gte'] }),
    value: text(),
    points: number(),
  }),
  assignmentRules: group({
    priority: number(),
    teamId: requiredText(),
    utmSource: text(),
    minimumScore: number(),
    assigneeUserId: text(),
  }),
}
export const quotePolicyForm = defineCommandForm('quote-policy', {
  saleQuotations: requiredText({ oneOf: ['off', 'attach'] }),
})
