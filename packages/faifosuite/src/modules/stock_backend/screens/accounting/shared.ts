import { defineFormSchema } from '@faifoapp/ketjs-view'

export const ACCOUNTING_PATH = '/admin/stock/accounting'
const ACCOUNT_FIELDS = [
  'valuationAccountId',
  'supplierAccountId',
  'productionAccountId',
  'cogsAccountId',
  'gainAccountId',
  'lossAccountId',
] as const
// K7: what shipping posts to; optional, as stock is valued without them.
const DELIVERY_FIELDS = [
  'deliveryFeeAccountId',
  'carrierPayableAccountId',
  'carrierCodAccountId',
  'receivableAccountId',
] as const
// #2338: what an accepted lost or damaged claim posts to; optional until a claim is accepted.
const CLAIM_FIELDS = [
  'claimClearingAccountId',
  'claimReceivableAccountId',
  'claimLossAccountId',
  'claimGainAccountId',
] as const
export const ACCOUNTING_FIELDS = [
  'journalId',
  ...ACCOUNT_FIELDS,
  ...DELIVERY_FIELDS,
  ...CLAIM_FIELDS,
] as const
/** Every account is optional: a field left empty posts nothing. */
export const accountingForm = defineFormSchema({
  fields: Object.fromEntries(
    ACCOUNTING_FIELDS.map((name) => [name, { type: 'text', nullable: true, trim: false } as const]),
  ),
  unknown: 'drop',
})

export type AccountingField = (typeof ACCOUNTING_FIELDS)[number]
