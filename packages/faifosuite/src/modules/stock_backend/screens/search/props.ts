import type { Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { SEARCH_KINDS, searchQuery } from './shared.ts'
import type { SearchProps } from './shared.ts'

/** Every status a result can carry, keyed as the rows name them. */
const STATES = [
  ...['draft', 'waiting', 'confirmed', 'partially_available', 'reserved', 'assigned', 'done', 'cancel'].map(
    (state) => `state.${state}`,
  ),
  ...['archived', 'quarantined', 'depleted', 'expired', 'expiring', 'valid', 'noExpiry'].map(
    (condition) => `lot.condition.${condition}`,
  ),
  ...['counting', 'review', 'done', 'cancel'].map((state) => `count.state.${state}`),
  ...['draft', 'posted', 'cancel'].map((state) => `landedCost.state.${state}`),
  'search.state.active',
  'search.state.archived',
]
const labels = (_: Translator): SearchProps['labels'] => ({
  ...Object.fromEntries(
    [
      'title',
      'search',
      'searchSubmit',
      'name',
      'kind',
      'subject',
      'origin',
      'state',
      'start',
      'startHint',
      'empty',
      'emptyHint',
      'retry',
      'denied',
      'offline',
      'loadError',
    ].map((key) => [key, _(`stock_backend.search.${key}`)]),
  ),
  ...Object.fromEntries(
    SEARCH_KINDS.map((kind) => [
      `kind.${kind}`,
      _(
        ['lot', 'count', 'rule', 'landedCost'].includes(kind)
          ? `stock_backend.search.kind.${kind}`
          : `stock_backend.analysis.kind.${kind}`,
      ),
    ]),
  ),
  ...Object.fromEntries(STATES.map((key) => [key, _(`stock_backend.${key}`)])),
  locale: _.locale,
  region: _('stock_backend.search.title'),
  empty: _('stock_backend.search.empty'),
  emptyHint: _('stock_backend.search.emptyHint'),
  loadError: _('stock_backend.search.loadError'),
  retry: _('stock_backend.search.retry'),
  sortedAscending: _('backend.table.sortAscending'),
  sortedDescending: _('backend.table.sortDescending'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  loading: _('backend.relation.loading'),
})

/** What the search's islands start from; the rows come from the function the page names. */
export const stockSearchProps = (_: Translator, url: URL): SearchProps => {
  const query = searchQuery(url)
  return {
    key: `search:${query.href}`,
    query,
    source: inScope(url, '/_ket/fn/stock_backend.searchStock'),
    labels: labels(_),
  }
}
