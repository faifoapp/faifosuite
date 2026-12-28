import { parseListState } from '@faifoapp/ketjs'
import type { Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { agingListSearch, moveAnalysisListSearch, moveHistoryListSearch } from '../../search.ts'
import { stockReportSearch } from './search.ts'
import { STOCK_REPORTS, reportQuery } from './shared.ts'
import type { ReportColumn, ReportProps, StockReport } from './shared.ts'

type Column = Omit<ReportColumn, 'label'> & { label: string }
const COLUMNS: Record<StockReport, Column[]> = {
  analysis: [
    { key: 'dateText', label: 'analysis.col.date', kind: 'date', sort: 'date' },
    { key: 'pickingName', label: 'analysis.col.picking', kind: 'identifier', sort: 'pickingName' },
    { key: 'product', label: 'analysis.col.product', priority: 'primary', sort: 'product' },
    { key: 'kindText', label: 'analysis.col.kind' },
    { key: 'stateText', label: 'analysis.col.state', kind: 'status' },
    { key: 'demandText', label: 'analysis.col.demand', kind: 'number' },
    { key: 'quantityText', label: 'analysis.col.quantity', kind: 'number' },
    { key: 'uomName', label: 'valuation.col.uom' },
    { key: 'valueText', label: 'analysis.col.value', kind: 'currency', priority: 'secondary', sort: 'value' },
    { key: 'remainingText', label: 'analysis.col.remaining', kind: 'number', sort: 'remaining' },
    { key: 'remainingValueText', label: 'analysis.col.remainingValue', kind: 'currency' },
  ],
  aging: [
    { key: 'code', label: 'aging.col.code', kind: 'identifier', sort: 'code' },
    { key: 'name', label: 'aging.col.name', priority: 'primary', sort: 'name' },
    { key: 'warehouse', label: 'aging.col.warehouse' },
    { key: 'quantityText', label: 'aging.col.quantity', kind: 'number', sort: 'quantity' },
    { key: 'uomName', label: 'valuation.col.uom' },
    { key: 'age30Text', label: 'aging.col.age30', kind: 'number' },
    { key: 'age60Text', label: 'aging.col.age60', kind: 'number' },
    { key: 'age90Text', label: 'aging.col.age90', kind: 'number' },
    { key: 'ageOlderText', label: 'aging.col.ageOlder', kind: 'number', sort: 'ageOlder' },
    { key: 'oldestText', label: 'aging.col.oldest', kind: 'date', sort: 'oldest' },
    { key: 'valueText', label: 'aging.col.value', kind: 'currency', priority: 'secondary', sort: 'value' },
  ],
  history: [
    { key: 'dateText', label: 'history.col.date', kind: 'date', sort: 'doneAt' },
    { key: 'pickingName', label: 'history.col.picking', kind: 'identifier', sort: 'pickingName' },
    { key: 'product', label: 'history.col.product', priority: 'primary', sort: 'product' },
    { key: 'lot', label: 'history.col.lot', kind: 'identifier' },
    { key: 'from', label: 'history.col.from' },
    { key: 'to', label: 'history.col.to' },
    { key: 'quantityText', label: 'history.col.quantity', kind: 'number', sort: 'quantity' },
    { key: 'uomName', label: 'valuation.col.uom' },
    { key: 'kindText', label: 'history.col.kind' },
  ],
}
const SPECS = {
  analysis: moveAnalysisListSearch,
  aging: agingListSearch,
  history: moveHistoryListSearch,
} as const

const labels = (report: StockReport, _: Translator): ReportProps['labels'] => ({
  title: _(`stock_backend.${report}.title`),
  warehouse: _('stock_backend.valuation.warehouse'),
  allWarehouses: _('stock_backend.valuation.allWarehouses'),
  noMatches: _(`stock_backend.${report}.noMatches`),
  noMatchesHint: _('stock_backend.valuation.noMatchesHint'),
  denied: _(`stock_backend.${report}.denied`),
  offline: _('stock_backend.valuation.offline'),
  loadError: _(`stock_backend.${report}.loadError`),
  emptyHint: _(`stock_backend.${report}.emptyHint`),
  sortedAscending: _('product_backend.table.sortAscending'),
  sortedDescending: _('product_backend.table.sortDescending'),
  region: _(`stock_backend.${report}.title`),
  empty: _(`stock_backend.${report}.empty`),
  loading: _('backend.relation.loading'),
  retry: _('backend.relation.retry'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
})

/** What a report's islands start from: the address says it all, and the rows come from `/data`. */
export const reportProps =
  (report: StockReport) =>
  (_: Translator, url: URL): ReportProps => {
    const query = reportQuery(report, url)
    return {
      key: `${report}:${query.href}`,
      report,
      query,
      source: inScope(url, `${STOCK_REPORTS[report].path}/data`),
      labels: labels(report, _),
      columns: COLUMNS[report].map((column) => ({ ...column, label: _(`stock_backend.${column.label}`) })),
      search: stockReportSearch(report, _, parseListState(SPECS[report], url).state, query.href),
    }
  }
