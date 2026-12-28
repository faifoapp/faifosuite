import { parseListState } from '@faifoapp/ketjs'
import type { Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { landedCostListSearch } from '../../search.ts'
import { landedCostSearch } from './search.ts'
import { LANDED_COSTS_PATH, landedCostQuery } from './shared.ts'
import type { LandedCostProps } from './shared.ts'

const labels = (_: Translator): LandedCostProps['labels'] => ({
  ...Object.fromEntries(
    Object.entries({
      title: 'landedCost.title',
      name: 'landedCost.col.name',
      dateText: 'landedCost.col.date',
      vendor: 'landedCost.col.vendor',
      receipts: 'landedCost.col.receipts',
      totalText: 'landedCost.col.total',
      stateText: 'landedCost.col.state',
      sum: 'landedCost.sum',
      noMatches: 'landedCost.noMatches',
      noMatchesHint: 'landedCost.noMatchesHint',
      denied: 'landedCost.denied',
      offline: 'landedCost.offline',
      loadError: 'landedCost.loadError',
    }).map(([key, value]) => [key, _(`stock_backend.${value}`)]),
  ),
  emptyHint: _('stock_backend.landedCost.emptyHint'),
  sortedAscending: _('product_backend.table.sortAscending'),
  sortedDescending: _('product_backend.table.sortDescending'),
  region: _('stock_backend.landedCost.title'),
  empty: _('stock_backend.landedCost.empty'),
  loading: _('backend.relation.loading'),
  retry: _('backend.relation.retry'),
  loadError: _('stock_backend.landedCost.loadError'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
})

/** What the list's islands start from: the address says it all, and the rows come from `/data`. */
export const landedCostsProps = (_: Translator, url: URL): LandedCostProps => {
  const query = landedCostQuery(url)
  return {
    key: `landed-costs:${query.href}`,
    query,
    source: inScope(url, `${LANDED_COSTS_PATH}/data`),
    labels: labels(_),
    search: landedCostSearch(_, parseListState(landedCostListSearch, url).state, query.href),
  }
}
