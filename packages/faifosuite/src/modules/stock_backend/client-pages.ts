import { clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords, type PageOutline } from '../../ui/framed-page.tsx'
import { accountingPageView } from './screens/accounting/page.tsx'
import { ACCOUNTING_PATH } from './screens/accounting/shared.ts'
import { countPageView } from './screens/count/page.tsx'
import { countsPage } from './screens/counts/page.tsx'
import { COUNTS_PATH } from './screens/counts/shared.ts'
import { deliveryOverviewPageView } from './screens/delivery-overview/page.tsx'
import { statementPageView } from './screens/delivery-statement/page.tsx'
import { DELIVERY_PAGES } from './screens/delivery/page.tsx'
import { DELIVERY_PATHS } from './screens/delivery/shared.ts'
import { forecastDetailPageView } from './screens/forecast-detail/page.tsx'
import { forecastPage } from './screens/forecast/page.tsx'
import { FORECAST_PATH } from './screens/forecast/shared.ts'
import { handoverPageView } from './screens/handover/page.tsx'
import { inventoryPageView } from './screens/inventory/page.tsx'
import { landedCostPageView } from './screens/landed-cost/page.tsx'
import { landedCostsPage } from './screens/landed-costs/page.tsx'
import { LANDED_COSTS_PATH } from './screens/landed-costs/shared.ts'
import { locationsPageView } from './screens/locations/page.tsx'
import { LOCATIONS_PATH } from './screens/locations/paths.ts'
import { lotPageView } from './screens/lot/page.tsx'
import { lotsPageView } from './screens/lots/page.tsx'
import { LOTS_PATH } from './screens/lots/paths.ts'
import { overviewPageView } from './screens/overview/page.tsx'
import { pageTitles } from './screens/page-titles.ts'
import { pickingTypesPageView } from './screens/picking-types/page.tsx'
import { replenishmentRulePageView } from './screens/replenishment-rule/page.tsx'
import { replenishmentPage } from './screens/replenishment/page.tsx'
import { REPLENISHMENT_PATH } from './screens/replenishment/shared.ts'
import { REPORT_PAGES } from './screens/reports/page.tsx'
import { STOCK_REPORTS } from './screens/reports/shared.ts'
import { scrapPageView } from './screens/scrap/page.tsx'
import { scrapsPage } from './screens/scraps/page.tsx'
import { SCRAPS_PATH } from './screens/scraps/shared.ts'
import { stockSearchPage } from './screens/search/page.tsx'
import { SEARCH_PATH } from './screens/search/shared.ts'
import { shipmentPageView } from './screens/shipment/page.tsx'
import { stockRoutePageView } from './screens/stock-route/page.tsx'
import { stockRoutesPageView } from './screens/stock-routes/page.tsx'
import { STOCK_ROUTES_PATH } from './screens/stock-routes/paths.ts'
import { transferPageView } from './screens/transfer/page.tsx'
import { transfersPageView } from './screens/transfers/page.tsx'
import { transferQueue } from './screens/transfers/queue-title.ts'
import { TRANSFERS_PATH } from './screens/transfers/paths.ts'
import { valuationPage } from './screens/valuation/page.tsx'
import { VALUATION_PATH } from './screens/valuation/shared.ts'
import { warehousesPageView } from './screens/warehouses/page.tsx'

const page = framedPageRoute(outlineWords('stock_backend', pageTitles))
const named = (title: keyof typeof pageTitles.vi) => `stock_backend.${title}`

const board = (title: keyof typeof pageTitles.vi): PageOutline => ({ title: named(title), shape: 'board' })

/** A list, with the prefix of the islands that read its rows when it has them. */
const list = (title: keyof typeof pageTitles.vi, island?: string): PageOutline => ({
  title: named(title),
  shape: 'list',
  ...(island
    ? { islands: { controls: `${island}-controls`, body: `${island}-results`, footer: `${island}-footer` } }
    : {}),
})

/** A record is named by its answer: until then the page says which list it belongs to. */
const record = (
  collection: keyof typeof pageTitles.vi,
  island?: string,
  { create, width, actions }: { create?: keyof typeof pageTitles.vi; width?: 'wide'; actions?: 'none' } = {},
): PageOutline => ({
  title: (url) => named(create && url.pathname.endsWith('/new') ? create : collection),
  shape: 'record',
  ...(width ? { width } : {}),
  ...(actions ? { actions } : {}),
  ...(island ? { islands: { body: island } } : {}),
})

/** A transfer list asked for one kind of transfer carries that kind's name, as its menu entry does. */
const transfers: PageOutline = {
  title: (url) => named(transferQueue(url)?.title ?? 'transfer.list.title'),
  shape: 'list',
  chips: (url) => {
    const queue = transferQueue(url)
    return queue ? [named(queue.chip)] : []
  },
  islands: {
    controls: 'backend.row-list-controls',
    body: 'backend.row-list',
    footer: 'backend.row-list-footer',
  },
}

/** Addresses beside a collection's records that answer rows or a redirect instead of a page. */
const beside = (collection: string, ...names: string[]) => ({
  except: names.map((name) => `${collection}/${name}`),
})

/** The Stock pages the client opens, each with the view its server route renders and the outline shown until then. The first match wins. */
export const stockClientPages = clientPages(
  [
    page('/admin/stock', overviewPageView, board('overview.title')),
    page(SEARCH_PATH, stockSearchPage.view, list('search.title', 'stock.search')),
    page('/admin/stock/inventory', inventoryPageView, list('inventory.workspace.title')),
    page(TRANSFERS_PATH, transfersPageView, transfers),
    page(
      `${TRANSFERS_PATH}/{id}`,
      transferPageView,
      record('transfer.list.title', 'stock.transfer-page', { create: 'transfer.create.title' }),
      beside(TRANSFERS_PATH, 'read', 'bulk'),
    ),
    page(LOTS_PATH, lotsPageView, list('lot.list.title')),
    page(
      `${LOTS_PATH}/{id}`,
      lotPageView,
      record('lot.list.title', 'stock.lot-page', { width: 'wide', actions: 'none' }),
      beside(LOTS_PATH, 'new'),
    ),
    page(COUNTS_PATH, countsPage.view, list('count.title', 'stock.count')),
    page(
      `${COUNTS_PATH}/{id}`,
      countPageView,
      record('count.title', 'stock.count-session-page', {
        create: 'count.startTitle',
        width: 'wide',
        actions: 'none',
      }),
      beside(COUNTS_PATH, 'data'),
    ),
    page(SCRAPS_PATH, scrapsPage.view, list('scrap.title', 'stock.scrap')),
    page(
      `${SCRAPS_PATH}/{id}`,
      scrapPageView,
      record('scrap.title', 'stock.scrap-page', { create: 'scrap.create.title', actions: 'none' }),
      beside(SCRAPS_PATH, 'data'),
    ),
    page(REPLENISHMENT_PATH, replenishmentPage.view, list('replenishment.title', 'stock.replenishment')),
    page(
      `${REPLENISHMENT_PATH}/{id}`,
      replenishmentRulePageView,
      record('replenishment.title', 'stock.replenishment-page', {
        create: 'replenishment.create.title',
        actions: 'none',
      }),
      beside(REPLENISHMENT_PATH, 'data'),
    ),
    page(FORECAST_PATH, forecastPage.view, list('forecast', 'stock.forecast')),
    page(`${FORECAST_PATH}/{warehouseId}/{productId}`, forecastDetailPageView, {
      ...record('forecast', undefined, { actions: 'none' }),
      trail: () => [{ label: named('forecast'), href: FORECAST_PATH }, { label: named('forecast') }],
    }),
    page(LANDED_COSTS_PATH, landedCostsPage.view, list('landedCost.title', 'stock.landed-cost')),
    page(
      `${LANDED_COSTS_PATH}/{id}`,
      landedCostPageView,
      record('landedCost.title', 'stock.landed-cost-page', {
        create: 'landedCost.create.title',
        width: 'wide',
      }),
      beside(LANDED_COSTS_PATH, 'data'),
    ),
    page(VALUATION_PATH, valuationPage.view, list('valuation.title', 'stock.valuation')),
    page(STOCK_REPORTS.analysis.path, REPORT_PAGES.analysis.view, list('analysis.title', 'stock.report')),
    page(STOCK_REPORTS.aging.path, REPORT_PAGES.aging.view, list('aging.title', 'stock.report')),
    page(STOCK_REPORTS.history.path, REPORT_PAGES.history.view, {
      ...list('history.title', 'stock.report'),
      chips: (url) =>
        url.searchParams.get('preset') === 'thisMonth' ? [named('history.filter.thisMonth')] : [],
    }),
    page('/admin/stock/delivery', deliveryOverviewPageView, board('overview.delivery.title')),
    page(DELIVERY_PATHS.dispatch, DELIVERY_PAGES.dispatch.view, {
      ...list('dispatch.title', 'stock.delivery'),
      selection: { count: named('delivery.selectionCount'), command: named('dispatch.create') },
    }),
    page(DELIVERY_PATHS.shipments, DELIVERY_PAGES.shipments.view, {
      ...list('shipment.title', 'stock.delivery'),
      selection: { count: named('delivery.selectionCount'), command: named('shipment.handOverSelected') },
    }),
    page(`${DELIVERY_PATHS.shipments}/handover`, handoverPageView, record('handover.title')),
    page(
      `${DELIVERY_PATHS.shipments}/{id}`,
      shipmentPageView,
      record('shipment.title', 'stock.shipment-page', { width: 'wide' }),
      beside(DELIVERY_PATHS.shipments, 'data'),
    ),
    page(
      DELIVERY_PATHS.statements,
      DELIVERY_PAGES.statements.view,
      list('statement.title', 'stock.delivery'),
    ),
    page(
      `${DELIVERY_PATHS.statements}/{id}`,
      statementPageView,
      record('statement.title', 'stock.delivery-statement-page', { create: 'statement.new', width: 'wide' }),
      beside(DELIVERY_PATHS.statements, 'data'),
    ),
    page(DELIVERY_PATHS.carriers, DELIVERY_PAGES.carriers.view, list('carrier.title', 'stock.delivery')),
    page('/admin/stock/warehouses', warehousesPageView, list('warehouse.title')),
    page(LOCATIONS_PATH, locationsPageView, list('location.title')),
    page('/admin/stock/picking-types', pickingTypesPageView, list('pickingType.title')),
    page(STOCK_ROUTES_PATH, stockRoutesPageView, list('stockRoute.list.title')),
    page(
      `${STOCK_ROUTES_PATH}/{id}`,
      stockRoutePageView,
      record('stockRoute.list.title', undefined, { actions: 'none' }),
      beside(STOCK_ROUTES_PATH, 'new'),
    ),
    page(ACCOUNTING_PATH, accountingPageView, { ...record('accounting.title'), actions: 'none' }),
  ],
  'data-stock-client-pages-ready',
)
