import { text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import type { ForecastLine } from '../../../stock/forecast-outlook.ts'
import { FORECAST_PATH } from '../forecast/shared.ts'
import { forecastDetailPageView, forecastDetailTitle } from './page.tsx'

const forecastDetail =
  (ctx: ServeContext): Route =>
  async (url, req, params) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('stock.getForecastDetail', url, req))) return text('Forbidden', { status: 403 })
    const answer = (await ctx.call(
      'stock.getForecastDetail',
      { warehouseId: params.warehouseId, productId: params.productId },
      url,
      req,
    )) as Row
    const line = answer?.line as ForecastLine | null
    if (!line) return text('Not found', { status: 404 })
    if (!(await ctx.allows('purchase.getOrder', url, req)))
      line.drafts = line.drafts.map((event) =>
        event.kind === 'purchase' ? { ...event, href: undefined } : event,
      )
    const readsRules = await ctx.allows('stock.getOrderpointCollection', url, req)
    return adminClientPage(ctx, url, req, {
      title: forecastDetailTitle(line),
      translate: false,
      words: ['stock_backend.forecast', 'stock_backend.field.'],
      view: forecastDetailPageView,
      prepare: () => ({ href: url.href, line, readsRules }),
    })
  }

/** K40: the forecast of one product in one warehouse. */
export const forecastDetailRoutes = {
  [`${FORECAST_PATH}/{warehouseId}/{productId}`]: forecastDetail,
}
