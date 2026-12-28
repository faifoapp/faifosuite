import { text } from '@faifoapp/ketjs'
import type { RouteEntry, Row } from '@faifoapp/ketjs'
import { backendPage } from '../../../../ui/index.ts'
import { recordModalHref } from '../../../../ui/record-islands.tsx'
import { inScope } from '../../../../ui/scope.ts'
import { stockRecordBack } from '../../record-navigation.ts'
import { COUNTS_PATH } from '../counts/shared.ts'
import { recordPageRoute } from '../page-route.ts'
import { countSessionContext } from './context.ts'
import { countPageView } from './page.tsx'
import { CountPrint } from './print.tsx'

// K65: an operation's printed copy, a page of its own printed with the browser. `?values=1` asks for
// the copy with values, which only a done operation has and only a stock value reader may read.
const countPrint: RouteEntry = (ctx) => async (url, req, params) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') return text('GET', { status: 405 })
  const lang = ctx.localeOf(url, req)
  const _ = ctx.translate(lang)
  const source =
    url.searchParams.get('values') === '1' ? 'stock.getValuedCountReport' : 'stock.getCountReport'
  if (!(await ctx.allows(source, url, req))) return text('Forbidden', { status: 403 })
  const data = (await ctx.call(source, { id: params.id }, url, req)) as Row | null
  if (!data) return text(_('stock_backend.print.missing'), { status: 404 })
  const back = recordModalHref(new URL(inScope(url, COUNTS_PATH), url), {
    kind: 'stock.countSession',
    id: params.id,
  })
  return backendPage(ctx, req, {
    lang,
    title: `${_('stock_backend.count.minutesTitle')} ${String(data.name)}`,
    body: CountPrint({ _, data, back }),
  })
}

export const countRoutes = {
  [`${COUNTS_PATH}/{id}`]: recordPageRoute(countPageView, {
    words: ['stock_backend.count.'],
    active: COUNTS_PATH,
    load: async (ctx, url, req, id, _) => {
      const creating = id === 'new'
      if (!(await ctx.allows(creating ? 'stock.startCountSession' : 'stock.getCountSession', url, req)))
        return 'forbidden'
      const count = creating
        ? null
        : ((await ctx.call('stock.getCountSession', { id }, url, req)) as Row | null)
      if (!creating && !count) return 'missing'
      return {
        title: count ? String(count.name) : _('stock_backend.count.startTitle'),
        joint: 'stock_backend:count.page',
        props: { id, back: stockRecordBack(url, COUNTS_PATH), width: 'wide' },
      }
    },
  }),
  '/admin/stock/count-session/{id}/context': countSessionContext,
  '/admin/stock/count-session/{id}/print': countPrint,
}
