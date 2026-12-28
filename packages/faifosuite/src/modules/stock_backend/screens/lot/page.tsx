import { stockRecordPageView } from '../page-view.tsx'

/** A lot's own page. The `stock.lot-page` island renders the record and its guide; notes follow it. */
export const lotPageView = stockRecordPageView({ help: 'stock_backend.lot.help' })
