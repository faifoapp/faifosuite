import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm } from '../../../backend/forms.ts'
import { rowListTarget } from '../../../backend/row-list-read.ts'
import { createRfqHref, purchaseListPath } from '../../order-navigation.ts'
import type { PurchaseOrderList } from '../../order-navigation.ts'
import { crossSite, redirect } from '../../request.ts'
import { PURCHASE_WORDS } from '../../words.ts'
import { createPurchaseOrder } from '../order/create.ts'
import { legacyOrderLink } from '../order/legacy-link.ts'
import { orderListProps } from './props.ts'
import { purchaseListAnswer } from './read.ts'
import { purchaseListPageView } from './shell.tsx'

const listPage = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1], list: PurchaseOrderList) => {
  const legacy = await legacyOrderLink(ctx, url, req)
  if (legacy) return legacy
  if (!(await ctx.allows('purchase.listOrders', url, req))) return text('Forbidden', { status: 403 })
  const path = purchaseListPath(list)
  return adminClientPage(ctx, url, req, {
    title: `purchase_backend.${list}.title`,
    view: purchaseListPageView,
    words: PURCHASE_WORDS,
    prepare: async (_) => {
      const target = rowListTarget(url, `${url.pathname}${url.search}`, path)!
      const [initial, canCreate] = await Promise.all([
        purchaseListAnswer(ctx, url, req, target, list),
        list === 'rfqs' && ctx.allows('purchase.createOrder', url, req),
      ])
      return {
        list,
        rows: {
          ...orderListProps(_, list, {
            href: `${target.pathname}${target.search}`,
            read: inScope(url, `${path}/read`),
            page: inScope(url, `${path}/{id}`).replace('%7Bid%7D', '{id}'),
            bar: initial.search!,
            // Null on the orders list too: an order comes from a request.
            createHref: canCreate ? createRfqHref(url) : null,
          }),
          initial,
        },
      }
    },
  })
}

/** Requests for quotation. The native create form of an older page still posts here. */
export const rfqsRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') {
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const result = await createPurchaseOrder(ctx, url, req, await readForm(req))
      return redirect(result, `${url.pathname}${url.search}`, createRfqHref(url))
    }
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    return listPage(ctx, url, req, 'rfqs')
  }

/** Confirmed purchase orders. */
export const ordersRoute =
  (ctx: ServeContext): Route =>
  async (url, req) =>
    req.method === 'GET' ? listPage(ctx, url, req, 'orders') : text('GET', { status: 405 })
