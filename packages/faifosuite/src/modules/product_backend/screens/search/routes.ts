import { text } from '@faifoapp/ketjs'
import type { RouteEntry } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { searchPageView } from './shell.tsx'
import { PRODUCT_WORDS } from '../page-words.ts'
import { SEARCH_PATH, SEARCH_READ_FN } from './paths.ts'
export const searchRoutes: Record<string, RouteEntry> = {
  [SEARCH_PATH]: (ctx) => async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(SEARCH_READ_FN, url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'product_backend.search.title',
      view: searchPageView,
      words: PRODUCT_WORDS,
      prepare: () => ({ href: url.href }),
    })
  },
}
