import type { Row } from '@faifoapp/ketjs'
import { stockRecordBack } from '../../record-navigation.ts'
import { recordPageRoute } from '../page-route.ts'
import { SCRAPS_PATH } from '../scraps/shared.ts'
import { scrapContext } from './context.ts'
import { scrapPageView } from './page.tsx'

export const scrapRoutes = {
  [`${SCRAPS_PATH}/{id}`]: recordPageRoute(scrapPageView, {
    words: ['stock_backend.scrap.'],
    active: SCRAPS_PATH,
    load: async (ctx, url, req, id, _) => {
      const creating = id === 'new'
      if (!(await ctx.allows(creating ? 'stock.saveScrap' : 'stock.getScrap', url, req))) return 'forbidden'
      const scrap = creating ? null : ((await ctx.call('stock.getScrap', { id }, url, req)) as Row | null)
      if (!creating && !scrap) return 'missing'
      return {
        title: scrap ? String(scrap.name) : _('stock_backend.scrap.create.title'),
        joint: 'stock_backend:scrap.page',
        props: { id, back: stockRecordBack(url, SCRAPS_PATH), width: 'default' },
      }
    },
  }),
  '/admin/stock/scrap/{id}/context': scrapContext,
}
