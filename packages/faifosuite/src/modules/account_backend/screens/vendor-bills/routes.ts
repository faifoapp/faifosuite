import { common, createInvoice, invoiceFields, restore, VENDOR_BILL_TYPES } from '../../route-kit.ts'
import { documentCreateRoutes } from '../document-form/routes.ts'
import { vendorBillFormView } from '../document-form/view.ts'
import { accountMoveRoute } from '../move/routes.ts'
import { vendorBillList } from './list.ts'

const entries = documentCreateRoutes(vendorBillList, {
  vendorBill: true,
  submit: createInvoice,
  page: async (ctx, url, req, rejected) => {
    const data = await common(ctx, url, req)
    return {
      title: 'account_backend.vendorBill.create.title',
      view: vendorBillFormView,
      fields: async (_) =>
        restore(await invoiceFields(ctx, url, req, _, data, VENDOR_BILL_TYPES, rejected?.values), rejected),
    }
  },
})

export const routes = {
  '/admin/accounting/vendor-bills': entries.list,
  '/admin/accounting/vendor-bills/new': entries.create,
  '/admin/accounting/vendor-bills/{id}': accountMoveRoute('vendor'),
}
