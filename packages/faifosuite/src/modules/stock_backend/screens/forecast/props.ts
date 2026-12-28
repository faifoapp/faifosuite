import { parseListState } from '@faifoapp/ketjs'
import type { Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { forecastListSearch } from '../../search.ts'
import { forecastSearch } from './search.ts'
import { FORECAST_PATH, forecastQuery } from './shared.ts'
import type { ForecastProps } from './shared.ts'

const labels = (_: Translator): ForecastProps['labels'] => ({
  ...Object.fromEntries(
    Object.entries({
      title: 'forecast',
      product: 'forecast.col.product',
      warehouse: 'field.warehouse',
      usable: 'forecast.usable',
      incoming: 'forecast.incoming',
      outgoing: 'forecast.outgoing',
      forecast: 'forecast.value',
      onOrder: 'forecast.onOrder',
      minQuantity: 'field.minQuantity',
      shortDate: 'forecast.shortDate',
      statusLabel: 'forecast.col.status',
      empty: 'forecast.empty',
      emptyHint: 'forecast.emptyHint',
      noMatches: 'forecast.noMatches',
      noMatchesHint: 'forecast.noMatchesHint',
      denied: 'forecast.denied',
      offline: 'forecast.offline',
      loadError: 'forecast.loadError',
    }).map(([key, value]) => [key, _(`stock_backend.${value}`)]),
  ),
  empty: _('stock_backend.forecast.empty'),
  emptyHint: _('stock_backend.forecast.emptyHint'),
  loadError: _('stock_backend.forecast.loadError'),
  sortedAscending: _('product_backend.table.sortAscending'),
  sortedDescending: _('product_backend.table.sortDescending'),
  region: _('stock_backend.forecast'),
  loading: _('backend.relation.loading'),
  retry: _('backend.relation.retry'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
})

/** What the list's islands start from: the address says it all, and the rows come from `/data`. */
export const forecastProps = (_: Translator, url: URL): ForecastProps => {
  const query = forecastQuery(url)
  return {
    key: `forecast:${query.href}`,
    query,
    source: inScope(url, `${FORECAST_PATH}/data`),
    labels: labels(_),
    search: forecastSearch(_, parseListState(forecastListSearch, url).state, query.href),
  }
}
