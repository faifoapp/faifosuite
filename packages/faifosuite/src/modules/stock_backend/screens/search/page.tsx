import { stockListPage } from '../page-view.tsx'
import { StockSearchHelp } from './components/help.tsx'
import { searchControls, searchFooter, searchResults } from './list.tsx'

/** K55: Search in Stock, the page the topbar search opens from any stock screen. */
export const stockSearchPage = stockListPage({
  title: 'stock_backend.search.title',
  help: 'stock_backend.search.help',
  guide: (lang) => <StockSearchHelp lang={lang} />,
  island: 'stock.search',
  controls: searchControls,
  results: searchResults,
  footer: searchFooter,
})
