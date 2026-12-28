import { listPageRoute } from '../page-route.ts'
import { REPORT_PAGES } from './page.tsx'
import { reportProps } from './props.ts'
import { agingDataRoute, moveAnalysisDataRoute, moveHistoryDataRoute } from './read.tsx'
import { STOCK_REPORTS } from './shared.ts'
import type { StockReport } from './shared.ts'

const report = (name: StockReport, read: string) =>
  listPageRoute(REPORT_PAGES[name], {
    read,
    words: [`stock_backend.${name}.`, 'stock_backend.valuation.'],
    props: reportProps(name),
  })

export const reportRoutes = {
  [STOCK_REPORTS.analysis.path]: report('analysis', 'stock.listMoveAnalysis'),
  [`${STOCK_REPORTS.analysis.path}/data`]: moveAnalysisDataRoute,
  [STOCK_REPORTS.history.path]: report('history', 'stock.listMoveHistory'),
  [`${STOCK_REPORTS.history.path}/data`]: moveHistoryDataRoute,
  [STOCK_REPORTS.aging.path]: report('aging', 'stock.listStockAging'),
  [`${STOCK_REPORTS.aging.path}/data`]: agingDataRoute,
}
