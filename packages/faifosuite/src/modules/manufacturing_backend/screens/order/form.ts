import { defineFormSchema } from '@faifoapp/ketjs-view'

const optionalText = { type: 'text', empty: 'keep', trim: false } as const
const requiredText = { ...optionalText, required: true } as const

export const productionCreateForm = defineFormSchema({
  fields: {
    id: optionalText,
    name: requiredText,
    productId: optionalText,
    bomId: optionalText,
    productQty: requiredText,
    productUomId: requiredText,
    sourceLocationId: requiredText,
    productionLocationId: requiredText,
    destinationLocationId: requiredText,
    scheduledStart: requiredText,
  },
})

export const productionCommandForms = {
  cancel: defineFormSchema({ fields: { reason: { ...requiredText, trim: true } } }),
  close: defineFormSchema({ fields: { rest: requiredText } }),
  output: defineFormSchema({
    fields: { quantity: requiredText, lotName: optionalText, weight: optionalText },
  }),
  return: defineFormSchema({ fields: { productId: requiredText, quantity: requiredText } }),
  scrap: defineFormSchema({
    fields: { productId: requiredText, quantity: requiredText, reason: optionalText },
  }),
}

export function productionCommandName(action: string | undefined) {
  return action && Object.hasOwn(productionCommandForms, action)
    ? (action as keyof typeof productionCommandForms)
    : 'apply'
}

export const CREATE_FORM = 'manufacturing-order-create-form'
export const PLAN_FORM = 'manufacturing-order-plan'
export const CONSUME_FORM = 'manufacturing-order-consume'

export const qualityFormId = (checkId: string) =>
  `manufacturing-order-quality-${checkId.replace(/[^A-Za-z0-9_-]/g, '-')}`

/** A native submit the server refused: the page shows it again in the form it came from. */
export type RefusedOrderForm = {
  id: string
  values: Record<string, string>
  errors: Record<string, string>
}

/** The form of the order page a posted action came from. */
export const orderFormId = ({ action, checkId }: Record<string, string>) =>
  !action || action === 'plan' || action === 'confirm'
    ? PLAN_FORM
    : action === 'quality'
      ? qualityFormId(checkId ?? '')
      : `manufacturing-order-${action}`
