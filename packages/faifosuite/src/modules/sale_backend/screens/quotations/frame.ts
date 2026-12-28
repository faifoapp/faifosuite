import type { ClientPageFrameOf } from '../../../../ui/client-page.ts'
import { frameHref, frameLanguage, rowListFrame, rowListFrameBar } from '../../../../ui/row-list-frame.ts'
import { pageFrameWords } from '../search/frame-words.ts'
import { quotationListProps } from './props.ts'
import type { QuotationsPageData } from './shell.tsx'
import { quotationListWords } from './words.ts'

/** The quotations page while the client waits for it: no permission is known, so it offers no action. */
export const quotationsFrame: ClientPageFrameOf<QuotationsPageData> = {
  words: pageFrameWords(quotationListWords),
  data: (_, url, last) => ({
    list: rowListFrame(
      quotationListProps(_, {
        href: frameHref(url),
        read: '',
        bar: rowListFrameBar(_, 'sale-quotation-filter', _('sale_backend.quotations.title'), url),
        detailSuffix: '',
        printReport: undefined,
      }),
      last?.list,
    ),
    selection: null,
    createHref: null,
    lang: frameLanguage(_),
  }),
}
