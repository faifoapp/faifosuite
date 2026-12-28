import { text } from '@faifoapp/ketjs'
import type { RouteEntry } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { COMBO_PATH, COMBO_READ_FN } from './paths.ts'
import { combosPageView } from './shell.tsx'
import { PRODUCT_WORDS } from '../page-words.ts'
export const comboRoutes: Record<string, RouteEntry> = {
  [COMBO_PATH]: (ctx) => async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(COMBO_READ_FN, url, req))) return text('Forbidden', { status: 403 })
    const create = await ctx.allows('product.saveCombo', url, req)
    return adminClientPage(ctx, url, req, {
      title: 'product_backend.combo.title',
      view: combosPageView,
      words: PRODUCT_WORDS,
      prepare: () => ({ href: url.href, create }),
    })
  },
}
