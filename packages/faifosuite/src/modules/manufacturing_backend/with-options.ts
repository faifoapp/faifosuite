import manufacturingBackend from './index.ts'
import { commandRoute, orderRoute } from './routes.ts'
import type { ManufacturingOrderOptions } from './routes.ts'

export type ManufacturingBackendOptions = ManufacturingOrderOptions

/** Deployment-owned presentation choices; domain capabilities and permissions are unchanged. */
export function manufacturingBackendWith(options: ManufacturingBackendOptions = {}) {
  if (!options.countPieces) return manufacturingBackend
  return {
    ...manufacturingBackend,
    routes: {
      ...manufacturingBackend.routes,
      '/admin/manufacturing/order-command': commandRoute(orderRoute(options, 'command')),
      '/admin/manufacturing/orders/{id}/context': orderRoute(options, 'context'),
      '/admin/manufacturing/orders/{id}': orderRoute(options),
    },
  }
}
