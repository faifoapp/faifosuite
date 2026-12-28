import { defineFormSchema, validateForm, validationIssue } from '@faifoapp/ketjs-view'
import { SCRAP_REASONS } from './scrap-reasons.ts'

export const countStartForm = defineFormSchema({
  fields: {
    warehouseId: { type: 'text', required: true, trim: false },
    blind: { type: 'bool' },
    productIds: { type: 'json' },
  },
})

export const scrapDraftForm = defineFormSchema({
  fields: {
    warehouseId: { type: 'text', trim: false },
    productId: { type: 'text', required: true, trim: false },
    lotId: { type: 'text', nullable: true, trim: false },
    quantity: {
      type: 'text',
      required: true,
      validate: (value) =>
        (Number.isFinite(Number(value)) && Number(value) > 0.000001) ||
        validationIssue(null, 'min', undefined, { min: 0.000001 }),
    },
    reason: { type: 'text', required: true, trim: false, oneOf: SCRAP_REASONS },
    replenish: { type: 'bool' },
    note: { type: 'text', trim: false, empty: 'keep' },
  },
})

export const stockReasonForm = defineFormSchema({
  fields: { reason: { type: 'text', required: true, trim: true } },
})

/** Text a reader may clear: an emptied field is sent empty instead of being left out. */
const clearable = { type: 'text', trim: false, empty: 'keep' } as const
const chosen = { type: 'text', required: true, trim: false } as const
/** Rows a grid posts; a malformed post is null, which the function refuses at the grid. */
const posted = { type: 'json', nullable: true } as const

export const lotScrapForm = defineFormSchema({
  fields: {
    warehouseId: chosen,
    quantity: scrapDraftForm.fields.quantity,
    reason: { ...chosen, oneOf: SCRAP_REASONS },
    note: clearable,
  },
})

export const inventoryCountForm = defineFormSchema({
  fields: { productId: chosen, locationId: chosen },
})

export const countLineForm = defineFormSchema({
  fields: {
    productId: chosen,
    lotId: { type: 'text', nullable: true, trim: false },
    counted: { type: 'text', required: true },
    reason: clearable,
    reasonCode: clearable,
  },
})
export const countLinesForm = defineFormSchema({ fields: { lines: posted, removed: { type: 'json' } } })
export const countDetailsForm = defineFormSchema({ fields: { committee: posted, resolution: clearable } })
export const countSettlementForm = defineFormSchema({
  fields: { accountingDate: { type: 'text', required: true }, lines: { type: 'json' } },
})

/** The whole reorder rule: a key it does not name is dropped. */
export const orderpointFormSchema = defineFormSchema({
  fields: {
    productId: { type: 'id', required: true },
    warehouseId: { type: 'id', required: true },
    locationId: { type: 'id', required: true },
    trigger: { type: 'text', oneOf: ['auto', 'manual'] },
    minQuantity: { type: 'decimal', required: true, min: 0 },
    maxQuantity: { type: 'decimal', required: true, min: 0 },
    source: { type: 'text', nullable: true, oneOf: ['route', 'supplier', 'manufacture'] },
    replenishmentUomId: { type: 'id', nullable: true },
    routeId: { type: 'id', nullable: true },
    vendorId: { type: 'id', nullable: true },
    leadDays: { type: 'int', nullable: true, min: 0, max: 365 },
  },
  unknown: 'drop',
})

export const landedCostForm = defineFormSchema({
  fields: {
    vendorId: { type: 'text', nullable: true, trim: false },
    date: { type: 'text' },
    pickingIds: { type: 'json' },
    lines: { type: 'json' },
  },
})

export const deliveryStatementForm = defineFormSchema({
  fields: { carrierId: { type: 'text', trim: false }, date: { type: 'text' }, note: clearable },
})
export const statementSettlementForm = defineFormSchema({
  fields: { paidDate: { type: 'text', required: true }, journalId: { type: 'text', trim: false } },
})

export const shipmentForm = defineFormSchema({
  fields: {
    carrierId: { type: 'text', trim: false },
    trackingCode: { type: 'text' },
    weight: clearable,
    cod: clearable,
    note: clearable,
    recipientName: clearable,
    recipientPhone: clearable,
    recipientProvince: clearable,
    recipientCommune: clearable,
    recipientStreet: clearable,
  },
})
export const shipmentClaimForm = defineFormSchema({
  fields: {
    kind: chosen,
    liability: clearable,
    claimAmount: { type: 'text', required: true },
    handlerId: clearable,
    carrierReference: clearable,
    description: { type: 'text', required: true },
  },
})
export const shipmentClaimMoveForm = defineFormSchema({
  fields: { to: chosen, carrierReference: clearable, agreedAmount: clearable, note: clearable },
})

export const requiredStockReason = (value: unknown): string | null => {
  const checked = validateForm(stockReasonForm, { reason: String(value ?? '') })
  return checked.valid ? String(checked.values.reason) : null
}
