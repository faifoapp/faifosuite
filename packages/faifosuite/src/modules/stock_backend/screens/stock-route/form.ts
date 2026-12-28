import { defineFormSchema } from '@faifoapp/ketjs-view'
import { PROCUREMENT_METHODS, RULE_ACTIONS } from '../../../stock/routing.ts'

const name = { type: 'text', required: true } as const
const sequence = { type: 'int', nullable: true } as const
const place = { type: 'text', required: true, trim: false } as const

/** The route's own fields. */
export const routeForm = defineFormSchema({ fields: { name, sequence }, unknown: 'drop' })

/** The rule the page adds to its route. */
export const ruleForm = defineFormSchema({
  fields: {
    name,
    action: { type: 'text', required: true, oneOf: RULE_ACTIONS },
    sequence,
    locationSrcId: { type: 'text', nullable: true, trim: false },
    locationDestId: place,
    pickingTypeId: place,
    procureMethod: { type: 'text', required: true, oneOf: PROCUREMENT_METHODS },
  },
  unknown: 'drop',
})
