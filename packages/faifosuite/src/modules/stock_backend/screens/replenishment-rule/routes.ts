import { text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext } from '@faifoapp/ketjs'
import { REPLENISHMENT_PATH } from '../replenishment/shared.ts'
import { createOrderpoint, rulePage } from './create.ts'

const rule =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    const id = params.id ?? 'new'
    const creating = id === 'new'
    if (req.method === 'POST' && creating) return createOrderpoint(ctx, url, req)
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(creating ? 'stock.saveOrderpoint' : 'stock.listOrderpoints', url, req)))
      return text('Forbidden', { status: 403 })
    const rules = creating ? [] : ((await ctx.call('stock.listOrderpoints', {}, url, req)) as Row[])
    if (!creating && !rules.some((point) => point.id === id)) return text('Not found', { status: 404 })
    return rulePage(ctx, url, req, id)
  }

export const replenishmentRuleRoutes = {
  [`${REPLENISHMENT_PATH}/new`]: rule,
  [`${REPLENISHMENT_PATH}/{id}`]: rule,
}
