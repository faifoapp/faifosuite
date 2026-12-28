import { text } from '@faifoapp/ketjs'
import type { RouteEntry } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { unitCommandRoute } from './command.ts'
import { UNIT_COMMAND_PATH, UNIT_PATH, UNIT_READ_FN } from './paths.ts'
import { unitsPageView } from './shell.tsx'
import { PRODUCT_WORDS } from '../page-words.ts'

export const unitRoutes: Record<string, RouteEntry> = {
  [UNIT_PATH]: (ctx) => async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows(UNIT_READ_FN, url, req))) return text('Forbidden', { status: 403 })
    // `live` is the same for every viewer: whether this one may create is their allow-list.
    const create =
      Boolean((await ctx.live(req)).functions['uom.saveUnit']) && (await ctx.allows('uom.saveUnit', url, req))
    return adminClientPage(ctx, url, req, {
      title: 'product_backend.uom.title',
      view: unitsPageView,
      words: PRODUCT_WORDS,
      prepare: () => ({ href: url.href, create }),
    })
  },
  [UNIT_COMMAND_PATH]: unitCommandRoute,
}
