import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { CUSTOMER_INVOICES_PATH, PAYMENTS_PATH, VENDOR_BILLS_PATH } from './screens/document-list/paths.ts'
import { customerInvoiceFormView, paymentFormView, vendorBillFormView } from './screens/document-form/view.ts'
import { customerInvoicesFrame, paymentsFrame, vendorBillsFrame } from './screens/document-list/frame.ts'
import { documentFormFrame, moveFrame } from './screens/document-pending/frame.ts'
import { documentListView } from './screens/document-list/shell.tsx'
import { MOVE_LISTS } from './screens/move/return.ts'
import { moveDetailView } from './screens/move/view.ts'

export { documentFormSessions } from './screens/document-form/session.ts'

const INVOICE_SECTIONS = ['document', 'line', 'accounts']

/** The document screens the shell opens without a new document; the ledger's own screens register apart. */
export const documentClientPages = clientPages(
  [
    clientPageRoute(CUSTOMER_INVOICES_PATH, documentListView, { frame: customerInvoicesFrame }),
    clientPageRoute(VENDOR_BILLS_PATH, documentListView, { frame: vendorBillsFrame }),
    clientPageRoute(PAYMENTS_PATH, documentListView, { frame: paymentsFrame }),
    clientPageRoute(`${CUSTOMER_INVOICES_PATH}/new`, customerInvoiceFormView, {
      frame: documentFormFrame(
        'account-customer-invoice-form-page',
        'customerInvoice.create.title',
        INVOICE_SECTIONS,
      ),
    }),
    clientPageRoute(`${VENDOR_BILLS_PATH}/new`, vendorBillFormView, {
      frame: documentFormFrame('account-vendor-bill-form-page', 'vendorBill.create.title', INVOICE_SECTIONS),
    }),
    clientPageRoute(`${PAYMENTS_PATH}/new`, paymentFormView, {
      frame: documentFormFrame('account-payment-form-page', 'payment.create.title', [
        'payment',
        'settlement',
      ]),
    }),
    clientPageRoute(`${MOVE_LISTS.customer}/{id}`, moveDetailView, { frame: moveFrame('customer') }),
    clientPageRoute(`${MOVE_LISTS.vendor}/{id}`, moveDetailView, { frame: moveFrame('vendor') }),
    clientPageRoute(`${MOVE_LISTS.entry}/{id}`, moveDetailView, { frame: moveFrame('entry') }),
  ],
  'data-account-document-pages-ready',
)
