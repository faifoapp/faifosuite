import { stockListPage } from '../page-view.tsx'
import { ForecastHelp } from './components/help.tsx'
import { forecastControls, forecastFooter, forecastResults } from './list.tsx'

export const forecastPage = stockListPage({
  title: 'stock_backend.forecast',
  help: 'stock_backend.forecast.help',
  guide: (lang) => <ForecastHelp lang={lang} />,
  island: 'stock.forecast',
  controls: forecastControls,
  results: forecastResults,
  footer: forecastFooter,
})
