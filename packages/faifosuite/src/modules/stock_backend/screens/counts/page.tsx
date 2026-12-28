import { stockListPage } from '../page-view.tsx'
import { CountHelp } from '../count/components/help.tsx'
import { countControls, countFooter, countResults } from './list.tsx'

export const countsPage = stockListPage({
  title: 'stock_backend.count.title',
  help: 'stock_backend.count.help',
  guide: (lang) => <CountHelp lang={lang} id="stock-counts-help" />,
  island: 'stock.count',
  controls: countControls,
  results: countResults,
  footer: countFooter,
  createLabel: 'stock_backend.count.start',
  lock: { title: 'stock_backend.count.locked', message: 'stock_backend.count.lockedHint' },
})
