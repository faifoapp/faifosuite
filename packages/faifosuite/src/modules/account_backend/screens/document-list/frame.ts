import type { Translator } from '@faifoapp/ketjs'
import type { Messages } from '@faifoapp/ketjs-view/i18n'
import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import type { RowListColumn } from '../../../../ui/client/row-list-island.tsx'
import { frameHref, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { rowListLabels } from '../../../../ui/row-list-labels.ts'
import { collectionFrameWords } from '../../../backend/collection-words.ts'
import { invoiceColumns, paymentColumns } from './columns.ts'
import { CUSTOMER_INVOICES_PATH, PAYMENTS_PATH, VENDOR_BILLS_PATH } from './paths.ts'
import type { DocumentListData } from './types.ts'
import { documentListWords } from './words.ts'

const named = (module: string, words: Record<string, string>) =>
  Object.fromEntries(Object.entries(words).map(([key, value]) => [`${module}.${key}`, value]))
const wordsIn = (lang: 'vi' | 'en') => ({
  ...named('backend', collectionFrameWords[lang]),
  ...named('account_backend', documentListWords[lang]),
})
const words: Messages = { vi: wordsIn('vi'), en: wordsIn('en') }

/** A document list while the client waits for it: no permission is known, so it offers no action. */
const documentFrame = (
  title: string,
  marker: string,
  path: string,
  columns: (_: Translator) => RowListColumn[],
): ClientPageFrameOf<DocumentListData> => ({
  words,
  data: (_, url, last) => ({
    title: _(title),
    help: null,
    list: rowListFrame(
      {
        read: '',
        href: frameHref(url),
        marker,
        lang: _.locale,
        columns: columns(_),
        labels: rowListLabels(_, { empty: '', emptyHint: '', announce: '', announceNone: '' }),
        controls: {
          kind: 'bar',
          config: rowListFrameBar(_, `${marker}-filter`, _('backend.search.placeholder'), url),
        },
        open: { kind: 'page', path, returnPath: url.pathname },
        chooseColumns: true,
      },
      last?.list,
    ),
  }),
})

export const customerInvoicesFrame = documentFrame(
  'account_backend.customerInvoices.title',
  'account-customer-invoice',
  `${CUSTOMER_INVOICES_PATH}/{id}`,
  invoiceColumns,
)
export const vendorBillsFrame = documentFrame(
  'account_backend.vendorBills.title',
  'account-vendor-bill',
  `${VENDOR_BILLS_PATH}/{id}`,
  invoiceColumns,
)
export const paymentsFrame = documentFrame(
  'account_backend.payments.title',
  'account-payment',
  `${PAYMENTS_PATH}/{id}`,
  paymentColumns,
)
