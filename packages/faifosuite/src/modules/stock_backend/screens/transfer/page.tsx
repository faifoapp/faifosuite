import { stockRecordPageView } from '../page-view.tsx'
import { TransferHelp } from './components/help.tsx'

/**
 * A transfer's own page. The `stock.transfer-page` island renders the RecordPage, its title, actions,
 * grids and rail (see record.tsx). The page's guide sits beside it in the content slot, opened from
 * the rail's Help or the page's own Help button.
 */
export const transferPageView = stockRecordPageView({
  help: 'stock_backend.transfer.help',
  guide: (lang) => <TransferHelp lang={lang} />,
})
