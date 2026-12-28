import { parseListState } from '@faifoapp/ketjs'
import type { Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { DELIVERY_SPECS, deliverySearch } from './search.ts'
import { DELIVERY_PATHS, DELIVERY_TITLES, deliveryQuery } from './shared.ts'
import type { DeliveryBulk, DeliveryColumn, DeliveryList, DeliveryProps } from './shared.ts'

const EMPTY: Record<DeliveryList, string> = {
  dispatch: 'dispatch',
  shipments: 'shipment',
  statements: 'statement',
  carriers: 'carrier',
}

const columns = (_: Translator, list: DeliveryList): DeliveryColumn[] => {
  const w = (key: string) => _(`stock_backend.${key}`)
  if (list === 'dispatch')
    return [
      { key: 'name', label: w('delivery.picking'), kind: 'identifier', priority: 'primary', sort: 'name' },
      { key: 'partner', label: w('delivery.customer'), priority: 'secondary', sort: 'partner' },
      { key: 'order', label: w('delivery.order') },
      { key: 'warehouse', label: w('delivery.warehouse') },
      { key: 'scheduledText', label: w('delivery.scheduled'), kind: 'date', sort: 'scheduled' },
      { key: 'shipment', label: w('shipment.record'), kind: 'identifier' },
      { key: 'carrier', label: w('delivery.carrier') },
      { key: 'codText', label: w('delivery.cod'), kind: 'currency' },
      { key: 'statusText', label: w('delivery.status'), kind: 'status' },
    ]
  if (list === 'shipments')
    return [
      { key: 'name', label: w('shipment.name'), kind: 'identifier', priority: 'primary', sort: 'name' },
      { key: 'tracking', label: w('shipment.tracking'), kind: 'identifier' },
      { key: 'partner', label: w('delivery.customer'), priority: 'secondary', sort: 'partner' },
      { key: 'picking', label: w('delivery.picking'), kind: 'identifier' },
      { key: 'carrier', label: w('delivery.carrier') },
      { key: 'warehouse', label: w('delivery.warehouse') },
      { key: 'codText', label: w('delivery.cod'), kind: 'currency', sort: 'cod' },
      { key: 'feeText', label: w('delivery.fees'), kind: 'currency' },
      { key: 'statusText', label: w('delivery.status'), kind: 'status' },
    ]
  if (list === 'statements')
    return [
      { key: 'name', label: w('statement.name'), kind: 'identifier', priority: 'primary', sort: 'name' },
      { key: 'carrier', label: w('delivery.carrier'), priority: 'secondary' },
      { key: 'dateText', label: w('statement.date'), kind: 'date', sort: 'date' },
      { key: 'count', label: w('statement.count'), kind: 'number' },
      { key: 'codText', label: w('delivery.cod'), kind: 'currency' },
      { key: 'feeText', label: w('delivery.fees'), kind: 'currency' },
      { key: 'netText', label: w('statement.net'), kind: 'currency', sort: 'net' },
      { key: 'statusText', label: w('delivery.status'), kind: 'status' },
    ]
  return [
    { key: 'code', label: w('carrier.code'), kind: 'identifier', sort: 'code' },
    { key: 'name', label: w('carrier.name'), priority: 'primary', sort: 'name' },
    { key: 'baseFeeText', label: w('carrier.baseFee'), kind: 'currency' },
    { key: 'extraKgFeeText', label: w('carrier.extraKgFee'), kind: 'currency' },
    { key: 'codFeeRateText', label: w('carrier.codFeeRate'), kind: 'number' },
    { key: 'isDefaultText', label: w('carrier.isDefault') },
    { key: 'statusText', label: w('delivery.status'), kind: 'status' },
  ]
}

const labels = (_: Translator, list: DeliveryList): DeliveryProps['labels'] => ({
  ...Object.fromEntries(
    Object.entries({
      noMatches: 'delivery.noMatches',
      noMatchesHint: 'delivery.noMatchesHint',
      denied: 'delivery.denied',
      offline: 'delivery.offline',
      loadError: 'delivery.loadError',
      selectionCount: 'delivery.selectionCount',
      bulkSkipped: 'delivery.bulkSkipped',
      'skip.hasShipment': 'delivery.skip.hasShipment',
      'skip.closed': 'delivery.skip.closed',
      'skip.notBooked': 'delivery.skip.notBooked',
      'skip.waitingGoods': 'delivery.skip.waitingGoods',
      'skip.changed': 'delivery.skip.changed',
      'skip.missing': 'delivery.skip.missing',
    }).map(([key, value]) => [key, _(`stock_backend.${value}`)]),
  ),
  title: _(DELIVERY_TITLES[list]),
  region: _(DELIVERY_TITLES[list]),
  loadError: _('stock_backend.delivery.loadError'),
  empty: _(`stock_backend.${EMPTY[list]}.empty`),
  emptyHint: _(`stock_backend.${EMPTY[list]}.emptyHint`),
  sortedAscending: _('product_backend.table.sortAscending'),
  sortedDescending: _('product_backend.table.sortDescending'),
  loading: _('backend.relation.loading'),
  retry: _('backend.relation.retry'),
  previousPage: _('backend.chrome.previous'),
  nextPage: _('backend.chrome.next'),
  selectAll: _('backend.table.selectAll'),
  selectRow: _('backend.table.selectRow'),
})

/** What a shipping list's islands start from; the rows come from `/data`. */
export const deliveryProps = (
  _: Translator,
  url: URL,
  list: DeliveryList,
  bulk: DeliveryBulk | null = null,
): DeliveryProps => {
  const path = DELIVERY_PATHS[list]
  const query = deliveryQuery(path, url)
  return {
    key: `delivery-${list}:${query.href}`,
    list,
    path,
    query,
    source: inScope(url, `${path}/data`),
    columns: columns(_, list),
    labels: labels(_, list),
    search: deliverySearch(_, list, parseListState(DELIVERY_SPECS[list], url).state, query.href),
    bulk,
  }
}
