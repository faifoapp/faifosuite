import { defineFormSchema, validationIssue } from '@faifoapp/ketjs-view'
import type { FormSchema, FormValues } from '@faifoapp/ketjs-view'

const optionalAmount = { type: 'text', nullable: true, empty: 'null', trim: true } as const
const threshold = {
  ...optionalAmount,
  pattern: /^\d{1,15}(\.\d{1,2})?$/,
  validate: (value: unknown) =>
    value === null || Number(value) > 0 || validationIssue(null, 'min', undefined, { min: 0.01 }),
} as const
const revision = { type: 'int', required: true } as const

export const purchaseApprovalForm = defineFormSchema({
  fields: { approvalAmount: threshold, finalApprovalAmount: threshold, expectedRevision: revision },
})

export const purchaseToleranceForm = defineFormSchema({
  fields: {
    priceTolerance: {
      ...optionalAmount,
      pattern: /^\d{1,3}(\.\d{1,2})?$/,
      validate: (value: unknown) =>
        Number(value) <= 100 || validationIssue(null, 'max', undefined, { max: 100 }),
    },
    expectedRevision: revision,
  },
})

/** The over-receipt tolerance, saved on its own: it has no part in the approval revision. */
export const purchaseReceiptForm = defineFormSchema({
  fields: {
    overReceiptPercent: {
      ...optionalAmount,
      pattern: /^\d{1,3}(\.\d{1,2})?$/,
      validate: (value: unknown) =>
        Number(value) <= 100 || validationIssue(null, 'max', undefined, { max: 100 }),
    },
  },
})

export const purchaseConfigurationForm = defineFormSchema({
  fields: { ...purchaseApprovalForm.fields, ...purchaseToleranceForm.fields },
})

export const purchaseConfigurationInput = (schema: FormSchema, read: (name: string) => unknown): FormValues =>
  Object.fromEntries(
    Object.keys(schema.fields).flatMap((name) => {
      const value = read(name)
      return value === undefined ? [] : [[name, typeof value === 'string' ? value.trim() : value]]
    }),
  )
