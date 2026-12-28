import type { Translator } from '@faifoapp/ketjs'

/** How the invoice and bill forms group their fields: the document, its line, then the accounts. */
export const invoiceFormSections = (_: Translator) => [
  {
    title: _('account_backend.form.section.document'),
    fields: ['journalId', 'moveType', 'partnerId', 'invoiceDate', 'paymentTermId', 'invoiceDateDue', 'ref'],
  },
  {
    title: _('account_backend.form.section.line'),
    fields: [
      'description',
      'productId',
      'productUomId',
      'quantity',
      'priceUnit',
      'discount',
      'taxId',
      'secondTaxId',
    ],
  },
  {
    title: _('account_backend.form.section.accounts'),
    fields: ['lineAccountId', 'counterpartAccountId', 'taxAccountId'],
  },
]
