import { stockListPage } from '../page-view.tsx'
import { StockReportHelp } from './components/help.tsx'
import { stockReportControls, stockReportFooter, stockReportResults } from './list.tsx'
import type { ReportProps, StockReport } from './shared.ts'

/** Analysis and aging show stock value and share its locked hint; the history has one of its own. */
const reportPage = (report: StockReport, lockedHint: string) =>
  stockListPage<ReportProps>({
    title: `stock_backend.${report}.title`,
    help: `stock_backend.${report}.help`,
    guide: (lang) => <StockReportHelp report={report} lang={lang} />,
    island: 'stock.report',
    controls: stockReportControls,
    results: stockReportResults,
    footer: stockReportFooter,
    lock: { title: `stock_backend.${report}.locked`, message: lockedHint },
  })

export const REPORT_PAGES = {
  analysis: reportPage('analysis', 'stock_backend.valuation.lockedHint'),
  aging: reportPage('aging', 'stock_backend.valuation.lockedHint'),
  history: reportPage('history', 'stock_backend.history.lockedHint'),
} as const
