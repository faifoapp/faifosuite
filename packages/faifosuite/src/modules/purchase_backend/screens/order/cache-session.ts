import { text, withHeaders, type RouteEntry } from '@faifoapp/ketjs'
import { appCacheSession } from '../../../backend/cache-session.ts'

/** Confirms the reader's session and scope for one order they may read now. */
export const purchaseOrderCacheSession: RouteEntry = (ctx) => async (url, req, params) => {
  const refuse = (status: number) => withHeaders(text('', { status }), { 'cache-control': 'no-store' })
  if (req.method !== 'GET') return refuse(405)
  if (!params.id || params.id === 'new') return refuse(404)
  if (!(await ctx.allows('purchase.getOrder', url, req))) return refuse(403)
  if (!(await ctx.call('purchase.getOrder', { id: params.id }, url, req))) return refuse(404)
  return appCacheSession(ctx)(url, req, params)
}
