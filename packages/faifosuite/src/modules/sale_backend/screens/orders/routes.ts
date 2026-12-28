import { salePrintSelection } from '../print-selection/route.ts'
import { saleScopeQuery } from '../../record/routes.ts'
import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { rowListBar, rowListTarget } from '../../../backend/row-list-read.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { saleOrderListSearch } from '../search/order-spec.ts'
import { orderBarOptions } from './bar.ts'
import { ORDERS_MARKER, ORDERS_PATH, ORDERS_READ_PATH } from './paths.ts'
import { orderPrintReport } from './print.ts'
import { orderListProps } from './props.ts'
import { narrowedVariant, readOrders } from './read.ts'
import { ordersPageView } from './shell.tsx'

/** The sales orders list: the frame and title from the server, the rows from the islands. */
export const ordersRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    if (!(await ctx.allows('sale.listOrders', url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'sale_backend.orders.title',
      view: ordersPageView,
      prepare: async (_, client) => {
        const target = rowListTarget(url, `${url.pathname}${url.search}`, ORDERS_PATH)!
        const bar = await rowListBar(
          ctx,
          url,
          req,
          saleOrderListSearch,
          target,
          await orderBarOptions(ctx, url, req, _),
        )
        const printReport = await orderPrintReport(ctx, url, req)
        const selection = (await ctx.allows('sale.getOrder', url, req))
          ? salePrintSelection(_, url, ORDERS_MARKER, printReport)
          : null
        const list = orderListProps(_, {
          href: `${target.pathname}${target.search}`,
          read: `${ORDERS_READ_PATH}${saleScopeQuery(url)}`,
          bar,
          detailSuffix: saleScopeQuery(url),
          printReport,
          selection,
        })
        const productId = url.searchParams.get('productId') || null
        const without = new URL(url)
        without.searchParams.delete('productId')
        const initial = client ? await readOrders(ctx, url, req, list.href) : null
        return {
          list: initial ? { ...list, initial } : list,
          selection,
          lang: _.locale === 'en' ? ('en' as const) : ('vi' as const),
          ...(productId
            ? {
                narrowedTo: {
                  label: await narrowedVariant(ctx, url, req, productId),
                  clearHref: `${without.pathname}${without.search}`,
                },
              }
            : {}),
        }
      },
    })
  }

/** One page of sales orders for the islands, answered to whoever may open the list. */
export const ordersReadRoute = rowListReadRoute(readOrders)
