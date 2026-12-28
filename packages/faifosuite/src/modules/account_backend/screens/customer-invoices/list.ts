import { CUSTOMER_INVOICE_TYPES } from '../../route-kit.ts'
import { customerInvoiceListSearch } from '../../search.ts'
import { invoiceColumns } from '../document-list/columns.ts'
import { invoiceList } from '../document-list/invoices.ts'
import type { DocumentList } from '../document-list/types.ts'
import { CUSTOMER_INVOICES_PATH } from '../document-list/paths.ts'

export const customerInvoiceList: DocumentList = {
  ...invoiceList(CUSTOMER_INVOICE_TYPES, 'customerInvoice'),
  path: CUSTOMER_INVOICES_PATH,
  marker: 'account-customer-invoice',
  barName: 'account-customer-invoice-filter',
  bodyId: 'account-customer-invoice-list',
  search: customerInvoiceListSearch,
  words: {
    title: 'account_backend.customerInvoices.title',
    create: 'account_backend.action.create',
    empty: 'account_backend.customerInvoice.empty',
    emptyHint: 'account_backend.customerInvoice.emptyHint',
  },
  open: { path: `${CUSTOMER_INVOICES_PATH}/{id}` },
  columns: async (_) => invoiceColumns(_),
}
