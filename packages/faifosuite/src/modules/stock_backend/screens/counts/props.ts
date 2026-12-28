import { parseListState } from '@faifoapp/ketjs'
import type { Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { countListSearch } from '../../search.ts'
import { countSearch } from './search.ts'
import { COUNTS_PATH, countQuery } from './shared.ts'
import type { CountProps } from './shared.ts'

const labels = (_: Translator): CountProps['labels'] => ({
  ...Object.fromEntries(
    Object.entries({
      title: 'count.title',
      name: 'count.col.name',
      warehouse: 'count.col.warehouse',
      scopeText: 'count.col.scope',
      dateText: 'count.col.date',
      linesText: 'count.col.lines',
      differingText: 'count.col.differing',
      stateText: 'count.col.state',
      allWarehouses: 'count.allWarehouses',
      noMatches: 'count.noMatches',
      noMatchesHint: 'count.noMatchesHint',
      denied: 'count.denied',
      offline: 'count.offline',
      loadError: 'count.loadError',
    }).map(([key, value]) => [key, _(`stock_backend.${value}`)]),
  ),
  emptyHint: _('stock_backend.count.emptyHint'),
  sortedAscending: _('product_backend.table.sortAscending'),
  sortedDescending: _('product_backend.table.sortDescending'),
  region: _('stock_backend.count.title'),
  empty: _('stock_backend.count.empty'),
  loading: _('backend.relation.loading'),
  retry: _('backend.relation.retry'),
  loadError: _('stock_backend.count.loadError'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
})

/** What the list's islands start from: the address says it all, and the rows come from `/data`. */
export const countsProps = (_: Translator, url: URL): CountProps => {
  const query = countQuery(url)
  return {
    key: `counts:${query.href}`,
    query,
    source: inScope(url, `${COUNTS_PATH}/data`),
    labels: labels(_),
    search: countSearch(_, parseListState(countListSearch, url).state, query.href),
  }
}
