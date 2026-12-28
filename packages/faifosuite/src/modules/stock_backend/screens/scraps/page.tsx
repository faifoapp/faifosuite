import { stockListPage } from '../page-view.tsx'
import { ScrapHelp } from '../scrap/components/help.tsx'
import { scrapControls, scrapFooter, scrapResults } from './list.tsx'

export const scrapsPage = stockListPage({
  title: 'stock_backend.scrap.title',
  help: 'stock_backend.scrap.help',
  guide: (lang) => <ScrapHelp lang={lang} />,
  island: 'stock.scrap',
  controls: scrapControls,
  results: scrapResults,
  footer: scrapFooter,
  lock: { title: 'stock_backend.scrap.locked', message: 'stock_backend.scrap.lockedHint' },
})
