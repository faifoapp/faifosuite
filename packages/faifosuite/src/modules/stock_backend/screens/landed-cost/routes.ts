import type { Row } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { LANDED_COSTS_PATH } from '../landed-costs/shared.ts'
import { recordPageRoute } from '../page-route.ts'
import { landedCostContext, readLandedCostContext } from './context.ts'
import { landedCostPageView } from './page.tsx'

/** A landed cost's page (`new` creates one); its island reads the context and renders the cost. */
export const landedCostRoutes = {
  [`${LANDED_COSTS_PATH}/{id}`]: recordPageRoute(landedCostPageView, {
    words: ['stock_backend.landedCost.'],
    lockedTitle: 'stock_backend.landedCost.title',
    load: async (ctx, url, req, id, _) => {
      const creating = id === 'new'
      if (!(await ctx.allows(creating ? 'stock.saveLandedCost' : 'stock.getLandedCost', url, req)))
        return 'locked'
      const cost = creating ? null : ((await ctx.call('stock.getLandedCost', { id }, url, req)) as Row | null)
      if (!creating && !cost) return 'missing'
      // A new cost opened from a receipt carries its context, `picking` included (see readLandedCostContext).
      const envelope =
        creating && url.searchParams.has('picking') ? await readLandedCostContext(ctx, url, req, 'new') : null
      return {
        title: cost ? String(cost.name) : _('stock_backend.landedCost.create.title'),
        joint: 'stock_backend:landed-cost.page',
        props: {
          id,
          ...(envelope && typeof envelope === 'object' ? { envelope } : {}),
          back: inScope(url, LANDED_COSTS_PATH),
          width: 'wide',
        },
      }
    },
  }),
  '/admin/stock/landed-cost/{id}/context': landedCostContext,
}
