import type { RouteEntry } from '@faifoapp/ketjs'
import { accountingRoutes } from './screens/accounting/routes.ts'
import { countRoutes } from './screens/count/routes.ts'
import { countsRoutes } from './screens/counts/routes.ts'
import { deliveryRoutes } from './screens/delivery/routes.ts'
import { deliveryOverviewRoutes } from './screens/delivery-overview/routes.ts'
import { deliveryStatementRoutes } from './screens/delivery-statement/routes.ts'
import { forecastRoutes } from './screens/forecast/routes.ts'
import { forecastDetailRoutes } from './screens/forecast-detail/routes.ts'
import { handoverRoutes } from './screens/handover/routes.ts'
import { inventoryRoutes } from './screens/inventory/routes.ts'
import { landedCostRoutes } from './screens/landed-cost/routes.ts'
import { landedCostsRoutes } from './screens/landed-costs/routes.ts'
import { locationsRoutes } from './screens/locations/routes.ts'
import { lotRoutes } from './screens/lot/routes.ts'
import { lotsRoutes } from './screens/lots/routes.ts'
import { overviewRoutes } from './screens/overview/routes.ts'
import { pickingTypesRoutes } from './screens/picking-types/routes.ts'
import { replenishmentRoutes } from './screens/replenishment/routes.ts'
import { replenishmentRuleRoutes } from './screens/replenishment-rule/routes.ts'
import { reportRoutes } from './screens/reports/routes.ts'
import { scrapRoutes } from './screens/scrap/routes.ts'
import { scrapsRoutes } from './screens/scraps/routes.ts'
import { searchRoutes } from './screens/search/routes.ts'
import { shipmentRoutes } from './screens/shipment/routes.ts'
import { stockRouteRoutes } from './screens/stock-route/routes.ts'
import { stockRoutesRoutes } from './screens/stock-routes/routes.ts'
import { transferRoutes } from './screens/transfer/routes.ts'
import { transfersRoutes } from './screens/transfers/routes.ts'
import { valuationRoutes } from './screens/valuation/routes.ts'
import { warehousesRoutes } from './screens/warehouses/routes.ts'
import { stockConfigurationContext } from './screens/configuration/context.ts'

/** Every Stock address. Each screen's folder declares its page, its reads and the forms it answers. */
export const routes: Record<string, RouteEntry> = {
  ...overviewRoutes,
  ...searchRoutes,
  ...inventoryRoutes,
  ...transfersRoutes,
  ...transferRoutes,
  ...lotsRoutes,
  ...lotRoutes,
  ...countsRoutes,
  ...countRoutes,
  ...scrapsRoutes,
  ...scrapRoutes,
  ...replenishmentRoutes,
  ...replenishmentRuleRoutes,
  ...forecastRoutes,
  ...forecastDetailRoutes,
  ...landedCostsRoutes,
  ...landedCostRoutes,
  ...valuationRoutes,
  ...reportRoutes,
  ...deliveryOverviewRoutes,
  ...deliveryRoutes,
  ...handoverRoutes,
  ...shipmentRoutes,
  ...deliveryStatementRoutes,
  ...warehousesRoutes,
  ...locationsRoutes,
  ...pickingTypesRoutes,
  ...stockRoutesRoutes,
  ...stockRouteRoutes,
  ...accountingRoutes,
  '/admin/stock/record/{kind}/{id}/context': stockConfigurationContext,
}
