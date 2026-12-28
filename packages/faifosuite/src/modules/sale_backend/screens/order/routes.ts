import type { RouteEntry } from '@faifoapp/ketjs'
import { saleOrderCommand } from '../../record/workflow.ts'
import { saleOrderCacheSession } from './cache-session.ts'
import { saleOrderContext } from './context.ts'
import { SALE_BULK_PRINT_PATH, salePrintSelectionRoute } from '../print-selection/route.ts'
import { newQuotationRoute } from './new-quotation-route.ts'
import { orderPaymentProofFileRoute, orderPaymentProofUploadRoute } from '../order-payments/proof-routes.ts'
import { orderDetailRoute } from './page-route.ts'

/** The order's page, its create route, its command and the page's context read. */
export const orderRoutes: Record<string, RouteEntry> = {
  [SALE_BULK_PRINT_PATH]: salePrintSelectionRoute,
  '/admin/sales/order-command': saleOrderCommand,
  '/admin/sales/record/{id}/context': saleOrderContext,
  '/admin/sales/record/{id}/cache-session': saleOrderCacheSession,
  '/admin/sales/record/{id}/payment-proof': orderPaymentProofUploadRoute,
  '/admin/sales/payments/{id}/proof': orderPaymentProofFileRoute,
  '/admin/sales/quotations/new': newQuotationRoute,
  '/admin/sales/quotations/{id}': orderDetailRoute,
  '/admin/sales/orders/{id}': orderDetailRoute,
}
