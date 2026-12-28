import type { Row } from '@faifoapp/ketjs'
import { stockRecordBack } from '../../record-navigation.ts'
import { DELIVERY_PATHS, DELIVERY_TITLES } from '../delivery/shared.ts'
import { recordPageRoute } from '../page-route.ts'
import { claimEvidenceFileRoute, claimEvidenceRoute } from './claim-routes.tsx'
import { shipmentContext } from './context.ts'
import { shipmentPageView } from './page.tsx'

export const shipmentRoutes = {
  [`${DELIVERY_PATHS.shipments}/{id}`]: recordPageRoute(shipmentPageView, {
    words: ['stock_backend.shipment.', 'stock_backend.delivery.'],
    lockedTitle: DELIVERY_TITLES.shipments,
    load: async (ctx, url, req, id) => {
      if (!(await ctx.allows('stock.getShipment', url, req))) return 'locked'
      const shipment = (await ctx.call('stock.getShipment', { id }, url, req)) as Row | null
      if (!shipment) return 'missing'
      return {
        title: String(shipment.name),
        joint: 'stock_backend:shipment.page',
        props: { id, back: stockRecordBack(url, DELIVERY_PATHS.shipments), width: 'wide' },
      }
    },
  }),
  '/admin/stock/shipment/{id}/context': shipmentContext,
  // #2338: a lost or damaged parcel's claim evidence, uploaded and served behind the claim's own reads.
  [`${DELIVERY_PATHS.shipments}/{id}/claim-evidence`]: claimEvidenceRoute,
  '/admin/stock/shipment-claims/{claimId}/evidence/{attachmentId}': claimEvidenceFileRoute,
}
