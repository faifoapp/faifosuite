// What the new-document forms send. The amounts, dates and accounts are judged by the command itself, so
// the browser only asks for what is always required and sends the rest as typed, spaces included.
import { defineFormContract, defineFormSchema, type FormContract } from '@faifoapp/ketjs-view'

const contract = (id: string, required: readonly string[], optional: readonly string[]): FormContract =>
  defineFormContract(
    `account.${id}`,
    defineFormSchema({
      fields: Object.fromEntries([
        ...required.map((name) => [name, { type: 'text', required: true }] as const),
        ...optional.map((name) => [name, { type: 'text', empty: 'keep' }] as const),
      ]),
    }),
  )

const invoice = (id: string) =>
  contract(
    id,
    ['journalId', 'partnerId', 'description', 'quantity', 'priceUnit'],
    [
      'moveType',
      'invoiceDate',
      'paymentTermId',
      'invoiceDateDue',
      'ref',
      'productId',
      'productUomId',
      'discount',
      'lineAccountId',
      'counterpartAccountId',
      'taxId',
      'secondTaxId',
      'taxAccountId',
    ],
  )

/** The contract of each form, by the `data-scope` it is drawn with. */
export const DOCUMENT_FORMS: Readonly<Record<string, FormContract>> = {
  'account-customer-invoice': invoice('customer-invoice'),
  'account-vendor-bill': invoice('vendor-bill'),
  'account-payment': contract(
    'payment',
    ['name', 'journalId', 'destinationAccountId', 'amount'],
    ['paymentType', 'partnerType', 'partnerId', 'date', 'memo', 'paymentReference', 'reconcileLineId'],
  ),
}
