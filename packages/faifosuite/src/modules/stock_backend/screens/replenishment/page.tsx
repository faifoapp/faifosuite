import { stockListPage } from '../page-view.tsx'
import { ReplenishmentHelp } from './components/help.tsx'
import { replenishmentControls, replenishmentFooter, replenishmentResults } from './list.tsx'

export const replenishmentPage = stockListPage({
  title: 'stock_backend.replenishment.title',
  help: 'stock_backend.replenishment.help',
  guide: (lang) => <ReplenishmentHelp lang={lang} />,
  island: 'stock.replenishment',
  controls: replenishmentControls,
  results: replenishmentResults,
  footer: replenishmentFooter,
})
