import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { seeOther } from '../../../backend/forms.ts'
import { crossSite, listPageRoute, withQuery } from '../page-route.ts'
import { createOrderpoint } from '../replenishment-rule/create.ts'
import { replenishmentPage } from './page.tsx'
import { replenishmentProps } from './props.ts'
import { replenishmentDataRoute } from './read.tsx'
import { REPLENISHMENT_PATH } from './shared.ts'
import { inScope } from '../../../../ui/scope.ts'

const list = listPageRoute(replenishmentPage, {
  read: 'stock.getOrderpointCollection',
  words: ['stock_backend.replenishment', 'stock_backend.action.'],
  props: replenishmentProps,
  createHref: async (url, may) =>
    (await may('stock.saveOrderpoint')) ? inScope(url, `${REPLENISHMENT_PATH}/new`) : null,
})

const collection =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method === 'POST') return createOrderpoint(ctx, url, req)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    return list(ctx)(url, req, params)
  }

/**
 * A cross-origin POST carries the signed-in operator's session cookie without
 * their intent, and this one orders goods, so it is refused.
 */
const run: RouteEntry = (ctx) => async (url, req, params) => {
  if (req.method !== 'POST') return text('POST', { status: 405 })
  if (crossSite(req)) return text('Forbidden', { status: 403 })
  const result = await ctx.call(
    'stock.runOrderpoint',
    { id: params.id, moveId: `${params.id}:${randomUUID()}` },
    url,
    req,
  )
  return seeOther(
    (result as { ok?: boolean }).ok
      ? inScope(url, REPLENISHMENT_PATH)
      : withQuery(url, REPLENISHMENT_PATH, 'invalid=1'),
  )
}

export const replenishmentRoutes = {
  [REPLENISHMENT_PATH]: collection,
  [`${REPLENISHMENT_PATH}/data`]: replenishmentDataRoute,
  [`${REPLENISHMENT_PATH}/{id}/run`]: run,
}
