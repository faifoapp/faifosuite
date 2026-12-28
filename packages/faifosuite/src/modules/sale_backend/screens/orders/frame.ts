import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameHref, frameLanguage, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { pageFrameWords } from '../search/frame-words.ts'
import { orderListProps } from './props.ts'
import type { OrdersPageData } from './shell.tsx'
import { orderListWords } from './words.ts'

/** The orders page while the client waits for it: no permission is known, so it offers no action. */
export const ordersFrame: ClientPageFrameOf<OrdersPageData> = {
  words: pageFrameWords(orderListWords),
  data: (_, url, last) => ({
    list: rowListFrame(
      orderListProps(_, {
        href: frameHref(url),
        read: '',
        bar: rowListFrameBar(_, 'sale-order-filter', _('sale_backend.orders.title'), url),
        detailSuffix: '',
        printReport: undefined,
      }),
      last?.list,
    ),
    selection: null,
    lang: frameLanguage(_),
    // The variant's name comes with the page; the notice keeps its place above the table.
    ...(url.searchParams.get('productId') ? { narrowedTo: { label: '…', clearHref: url.pathname } } : {}),
  }),
}
