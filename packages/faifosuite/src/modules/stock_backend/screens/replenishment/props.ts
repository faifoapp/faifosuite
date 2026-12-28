import { parseListState } from '@faifoapp/ketjs'
import type { Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { replenishmentListSearch } from '../../search.ts'
import { replenishmentSearch } from './search.ts'
import { REPLENISHMENT_PATH, replenishmentQuery } from './shared.ts'
import type { ReplenishmentProps } from './shared.ts'

const labels = (_: Translator): ReplenishmentProps['labels'] => ({
  ...Object.fromEntries(
    Object.entries({
      title: 'replenishment.title',
      product: 'replenishment.col.product',
      location: 'field.location',
      sourceName: 'replenishment.source',
      leadDays: 'replenishment.leadDays',
      forecasted: 'replenishment.col.forecasted',
      onOrder: 'replenishment.onOrder',
      minQuantity: 'field.minQuantity',
      maxQuantity: 'field.maxQuantity',
      toOrder: 'replenishment.col.toOrder',
      replenishmentUom: 'field.replenishmentUom',
      triggerLabel: 'field.trigger',
      empty: 'replenishment.empty',
      emptyHint: 'replenishment.emptyHint',
      noMatches: 'replenishment.noMatches',
      noMatchesHint: 'replenishment.noMatchesHint',
      denied: 'replenishment.denied',
      offline: 'replenishment.offline',
      loadError: 'replenishment.loadError',
    }).map(([key, value]) => [key, _(`stock_backend.${value}`)]),
  ),
  emptyHint: _('stock_backend.replenishment.emptyHint'),
  sortedAscending: _('product_backend.table.sortAscending'),
  sortedDescending: _('product_backend.table.sortDescending'),
  region: _('stock_backend.replenishment.title'),
  empty: _('stock_backend.replenishment.empty'),
  loading: _('backend.relation.loading'),
  retry: _('backend.relation.retry'),
  loadError: _('stock_backend.replenishment.loadError'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
})

/** What the list's islands start from: the address says it all, and the rows come from `/data`. */
export const replenishmentProps = (_: Translator, url: URL): ReplenishmentProps => {
  const query = replenishmentQuery(url)
  return {
    key: `replenishment:${query.href}`,
    query,
    source: inScope(url, `${REPLENISHMENT_PATH}/data`),
    labels: labels(_),
    search: replenishmentSearch(_, parseListState(replenishmentListSearch, url).state, query.href),
  }
}
