import { parseListState } from '@faifoapp/ketjs'
import type { Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { scrapListSearch } from '../../search.ts'
import { scrapSearch } from './search.ts'
import { SCRAPS_PATH, scrapQuery } from './shared.ts'
import type { ScrapProps } from './shared.ts'

const labels = (_: Translator): ScrapProps['labels'] => ({
  ...Object.fromEntries(
    Object.entries({
      title: 'scrap.title',
      name: 'scrap.col.name',
      dateText: 'scrap.col.date',
      warehouse: 'scrap.col.warehouse',
      product: 'scrap.col.product',
      lot: 'scrap.col.lot',
      quantityText: 'scrap.col.quantity',
      reasonText: 'scrap.col.reason',
      stateText: 'scrap.col.state',
      allWarehouses: 'scrap.allWarehouses',
      noMatches: 'scrap.noMatches',
      noMatchesHint: 'scrap.noMatchesHint',
      denied: 'scrap.denied',
      offline: 'scrap.offline',
      loadError: 'scrap.loadError',
    }).map(([key, value]) => [key, _(`stock_backend.${value}`)]),
  ),
  emptyHint: _('stock_backend.scrap.emptyHint'),
  sortedAscending: _('product_backend.table.sortAscending'),
  sortedDescending: _('product_backend.table.sortDescending'),
  region: _('stock_backend.scrap.title'),
  empty: _('stock_backend.scrap.empty'),
  loading: _('backend.relation.loading'),
  retry: _('backend.relation.retry'),
  loadError: _('stock_backend.scrap.loadError'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
})

/** What the list's islands start from: the address says it all, and the rows come from `/data`. */
export const scrapsProps = (_: Translator, url: URL): ScrapProps => {
  const query = scrapQuery(url)
  return {
    key: `scraps:${query.href}`,
    query,
    source: inScope(url, `${SCRAPS_PATH}/data`),
    labels: labels(_),
    search: scrapSearch(_, parseListState(scrapListSearch, url).state, query.href),
  }
}
