import { stockListPage } from '../page-view.tsx'
import { LandedCostHelp } from './components/help.tsx'
import { landedCostControls, landedCostFooter, landedCostResults } from './list.tsx'

export const landedCostsPage = stockListPage({
  title: 'stock_backend.landedCost.title',
  help: 'stock_backend.landedCost.help',
  guide: (lang) => <LandedCostHelp lang={lang} />,
  island: 'stock.landed-cost',
  controls: landedCostControls,
  results: landedCostResults,
  footer: landedCostFooter,
  lock: { title: 'stock_backend.landedCost.locked', message: 'stock_backend.landedCost.lockedHint' },
})
