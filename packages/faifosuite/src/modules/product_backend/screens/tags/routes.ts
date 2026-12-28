import { text } from '@faifoapp/ketjs'
import type { RouteEntry } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { TAG_PATH, TAG_READ_FN } from './paths.ts'
import { tagsPageView } from './shell.tsx'
import { PRODUCT_WORDS } from '../page-words.ts'
export const tagRoutes: Record<string, RouteEntry> = {
  [TAG_PATH]: (ctx) => async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(TAG_READ_FN, url, req))) return text('Forbidden', { status: 403 })
    const create = await ctx.allows('product.saveTag', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'product_backend.tag.title',
      view: tagsPageView,
      words: PRODUCT_WORDS,
      prepare: () => ({ href: url.href, create }),
    })
  },
}
