import type { RouteEntry } from '@faifoapp/ketjs'
import { BULK_PATH, CONTEXT_ROUTE, LIST_PATH, PARTNER_ROUTE, READ_PATH } from './paths.ts'
import { addressRoute } from './screens/partner/address-routes.ts'
import { partnerContext } from './screens/partner/context.ts'
import { partnerEditRoute, partnerRoute } from './screens/partner/routes.ts'
import { partnersBulkRoute } from './screens/partners/bulk.ts'
import { partnersReadRoute, partnersRoute } from './screens/partners/routes.ts'

export const routes: Record<string, RouteEntry> = {
  [LIST_PATH]: partnersRoute,
  [READ_PATH]: partnersReadRoute,
  [BULK_PATH]: partnersBulkRoute,
  [PARTNER_ROUTE]: partnerRoute,
  [CONTEXT_ROUTE]: partnerContext,
  [`${PARTNER_ROUTE}/edit`]: partnerEditRoute,
  [`${PARTNER_ROUTE}/addresses`]: addressRoute,
  [`${PARTNER_ROUTE}/addresses/{addressId}`]: addressRoute,
}

export { renderPartnerForm } from './screens/partner/routes.ts'
