import { common, createInvoice, CUSTOMER_INVOICE_TYPES, invoiceFields, restore } from '../../route-kit.ts'
import { documentCreateRoutes } from '../document-form/routes.ts'
import { customerInvoiceFormView } from '../document-form/view.ts'
import { accountMoveRoute } from '../move/routes.ts'
import { customerInvoiceList } from './list.ts'

const entries = documentCreateRoutes(customerInvoiceList, {
  submit: createInvoice,
  page: async (ctx, url, req, rejected) => {
    const data = await common(ctx, url, req)
    return {
      title: 'account_backend.customerInvoice.create.title',
      view: customerInvoiceFormView,
      fields: async (_) =>
        restore(
          await invoiceFields(ctx, url, req, _, data, CUSTOMER_INVOICE_TYPES, rejected?.values),
          rejected,
        ),
    }
  },
})

export const routes = {
  '/admin/accounting/customer-invoices': entries.list,
  '/admin/accounting/customer-invoices/new': entries.create,
  '/admin/accounting/customer-invoices/{id}': accountMoveRoute('customer'),
}
