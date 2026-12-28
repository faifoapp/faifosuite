import stockBackend from './index.ts'
import { countSessionContextWith } from './screens/count/context.ts'
import type { CountSessionOptions } from './screens/count/context.ts'
import { stockConfigurationContextWith } from './screens/configuration/context.ts'
import type { WarehouseField } from './screens/configuration/fields.ts'

export type StockBackendOptions = CountSessionOptions & {
  /** Warehouse form fields of modules Stock does not know. */
  warehouseFields?: readonly WarehouseField[]
}

/** Deployment-owned presentation choices; domain capabilities and permissions are unchanged. */
export function stockBackendWith(options: StockBackendOptions = {}) {
  if (!options.countPieces && !options.warehouseFields?.length) return stockBackend
  return {
    ...stockBackend,
    routes: {
      ...stockBackend.routes,
      ...(options.countPieces
        ? { '/admin/stock/count-session/{id}/context': countSessionContextWith(options) }
        : {}),
      ...(options.warehouseFields?.length
        ? {
            '/admin/stock/record/{kind}/{id}/context': stockConfigurationContextWith(options.warehouseFields),
          }
        : {}),
    },
  }
}
