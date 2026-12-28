import { text } from '@faifoapp/ketjs'
import type { RouteEntry } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { exportRoute } from './export.ts'
import { IMPORT_PATH, IMPORT_EXPORT_PATH, IMPORT_READ_FN } from './paths.ts'
import { importsPageView } from './shell.tsx'
import { PRODUCT_WORDS } from '../page-words.ts'

export const importRoutes: Record<string, RouteEntry> = {
  [IMPORT_EXPORT_PATH]: exportRoute,
  [IMPORT_PATH]: (ctx) => async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(IMPORT_READ_FN, url, req))) return text('Forbidden', { status: 403 })
    const create = await ctx.allows('product.importProducts', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'product_backend.import.title',
      view: importsPageView,
      words: PRODUCT_WORDS,
      prepare: () => ({ href: url.href, create }),
    })
  },
}
