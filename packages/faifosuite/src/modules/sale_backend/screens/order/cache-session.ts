import { text, withHeaders, type RouteEntry } from '@faifoapp/ketjs'
import { appCacheSession } from '../../../backend/cache-session.ts'

export const saleOrderCacheSession: RouteEntry = (ctx) => async (url, req, params) => {
  const refuse = (status: number) => withHeaders(text('', { status }), { 'cache-control': 'no-store' })
  if (req.method !== 'GET') return refuse(405)
  if (!params.id || params.id === 'new') return refuse(404)
  if (!(await ctx.allows('sale.getOrder', url, req))) return refuse(403)
  if (!(await ctx.call('sale.getOrder', { id: params.id }, url, req))) return refuse(404)
  return appCacheSession(ctx)(url, req, params)
}
