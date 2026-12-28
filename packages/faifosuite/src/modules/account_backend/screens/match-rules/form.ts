import { defineFormSchema, validationIssue } from '@faifoapp/ketjs-view'

export const MATCH_WEIGHTS = ['amount', 'reference', 'partner', 'date'] as const

const score = { type: 'int', required: true, min: 0 } as const

/** What `account.saveMatchRule` requires of a rule, said on the field it is about. */
export const matchRuleForm = defineFormSchema({
  fields: {
    name: { type: 'text', required: true, trim: true },
    weights: {
      type: 'object',
      required: true,
      fields: Object.fromEntries(MATCH_WEIGHTS.map((key) => [key, score])),
    },
    minimumScore: score,
    // Emptied, nothing is matched by itself.
    autoApproveScore: {
      type: 'int',
      nullable: true,
      empty: 'null',
      validate: (value, { minimumScore }) =>
        value === null ||
        typeof minimumScore !== 'number' ||
        Number(value) >= minimumScore ||
        validationIssue(null, 'min', undefined, { min: minimumScore }),
    },
  },
})
