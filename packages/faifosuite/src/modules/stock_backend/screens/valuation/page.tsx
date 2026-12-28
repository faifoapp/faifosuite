import { stockListPage } from '../page-view.tsx'
import { ValuationHelp } from './components/help.tsx'
import { valuationControls, valuationFooter, valuationResults } from './list.tsx'

export const valuationPage = stockListPage({
  title: 'stock_backend.valuation.title',
  help: 'stock_backend.valuation.help',
  guide: (lang) => <ValuationHelp lang={lang} />,
  island: 'stock.valuation',
  controls: valuationControls,
  results: valuationResults,
  footer: valuationFooter,
  lock: { title: 'stock_backend.valuation.locked', message: 'stock_backend.valuation.lockedHint' },
})
