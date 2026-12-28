import { text, type Route, type ServeContext } from '@faifoapp/ketjs'
import { formatMoney, formatNumber } from '../../../../ui/index.ts'
import { minorText, scaleOf, sumMoneyMinor } from '../../../account/money.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import type { AnyRow } from '../../../backend/screen.ts'
import { ORDERS_PATH, SESSIONS_PATH, posScopedHref } from '../../navigation.ts'
import { listOf, posLang } from '../../shared/read.ts'
import { overviewPageView, type PosOverviewData } from './page.tsx'

/** Every number opens the list it counts, narrowed to the same records. */
export const overviewRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('pos.listOrders', url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'pos_backend.dashboard.title',
      words: ['pos_backend.'],
      view: overviewPageView,
      prepare: async (_): Promise<PosOverviewData> => {
        const readsSessions = await ctx.allows('pos.listSessions', url, req)
        const [orders, sessions] = await Promise.all([
          ctx.call('pos.listOrders', {}, url, req) as Promise<AnyRow[]>,
          readsSessions ? listOf(ctx, url, req, 'pos.listSessions') : [],
        ])
        const paid = orders.filter((row) => ['paid', 'done'].includes(String(row.state)))
        const currency = paid[0]?.currency ?? 'VND'
        const scale = scaleOf(currency)
        const sales = minorText(
          sumMoneyMinor(
            paid.map((row) => row.amountTotal),
            scale,
          ),
          scale,
        )
        const metric = (id: string, value: string, path: string) => ({
          id,
          label: _(`pos_backend.dashboard.${id}`),
          value,
          href: posScopedHref(path, url),
        })
        const count = (rows: readonly AnyRow[]) => formatNumber(_.locale, rows.length)
        const paidOrders = `${ORDERS_PATH}?preset=paid&preset=done`
        return {
          lang: posLang(_),
          metrics: [
            ...(readsSessions
              ? [
                  metric(
                    'openSessions',
                    count(sessions.filter((row) => row.state !== 'closed')),
                    `${SESSIONS_PATH}?preset=opening_control&preset=opened&preset=closing_control&preset=pending_approval`,
                  ),
                ]
              : []),
            metric(
              'draftOrders',
              count(orders.filter((row) => row.state === 'draft')),
              `${ORDERS_PATH}?preset=draft`,
            ),
            metric('paidOrders', count(paid), paidOrders),
            metric('sales', formatMoney(_, sales, currency), paidOrders),
          ],
        }
      },
    })
  }
