import { parseListState } from '@faifoapp/ketjs'
import type { Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { valuationListSearch } from '../../search.ts'
import { valuationSearch } from './search.ts'
import { VALUATION_PATH, valuationQuery } from './shared.ts'
import type { ValuationProps } from './shared.ts'

const labels = (_: Translator): ValuationProps['labels'] => ({
  ...Object.fromEntries(
    Object.entries({
      title: 'valuation.title',
      code: 'valuation.col.code',
      name: 'valuation.col.name',
      quantityText: 'valuation.col.quantity',
      uomName: 'valuation.col.uom',
      averageCostText: 'valuation.col.averageCost',
      valueText: 'valuation.col.value',
      warehouse: 'valuation.warehouse',
      allWarehouses: 'valuation.allWarehouses',
      total: 'valuation.total',
      noMatches: 'valuation.noMatches',
      noMatchesHint: 'valuation.noMatchesHint',
      denied: 'valuation.denied',
      offline: 'valuation.offline',
      loadError: 'valuation.loadError',
    }).map(([key, value]) => [key, _(`stock_backend.${value}`)]),
  ),
  emptyHint: _('stock_backend.valuation.emptyHint'),
  sortedAscending: _('product_backend.table.sortAscending'),
  sortedDescending: _('product_backend.table.sortDescending'),
  region: _('stock_backend.valuation.title'),
  empty: _('stock_backend.valuation.empty'),
  loading: _('backend.relation.loading'),
  retry: _('backend.relation.retry'),
  loadError: _('stock_backend.valuation.loadError'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
})

/** What the list's islands start from: the address says it all, and the rows come from `/data`. */
export const valuationProps = (_: Translator, url: URL): ValuationProps => {
  const query = valuationQuery(url)
  return {
    key: `valuation:${query.href}`,
    query,
    source: inScope(url, `${VALUATION_PATH}/data`),
    labels: labels(_),
    search: valuationSearch(_, parseListState(valuationListSearch, url).state, query.href),
  }
}
