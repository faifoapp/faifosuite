import { text, withHeaders, type RouteEntry } from '@faifoapp/ketjs'
import { appCacheSession } from '../../backend/cache-session.ts'

const reads = new Set([
  'product_backend.searchTemplates',
  'product_backend.searchVariants',
  'stock_backend.searchProductTemplates',
  'stock_backend.searchProductVariants',
])

export const productCacheSession: RouteEntry = (ctx) => async (url, req, params) => {
  const refuse = (status: number) => withHeaders(text('', { status }), { 'cache-control': 'no-store' })
  if (req.method !== 'GET') return refuse(405)
  const source = url.searchParams.get('source')
  const id = url.searchParams.get('id')
  const templateId = url.searchParams.get('templateId')
  if (source === 'template' || source === 'variant') {
    if (!id || id === 'new') return refuse(404)
    if (!(await ctx.allows('product.getTemplate', url, req))) return refuse(403)
    if (source === 'template') {
      if (!(await ctx.allows('product.templateModalContext', url, req))) return refuse(403)
      if (!(await ctx.call('product.getTemplate', { id }, url, req))) return refuse(404)
    } else {
      if (!templateId || !(await ctx.allows('product.getVariant', url, req))) return refuse(403)
      const variant = (await ctx.call('product.getVariant', { id }, url, req)) as {
        templateId: string
      } | null
      if (variant?.templateId !== templateId) return refuse(404)
      if (!(await ctx.call('product.getTemplate', { id: templateId }, url, req))) return refuse(404)
    }
  } else if (!source || !reads.has(source) || !(await ctx.allows(source, url, req))) {
    return refuse(403)
  }
  return appCacheSession(ctx)(url, req, params)
}
