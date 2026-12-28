import { json, text } from '@faifoapp/ketjs'
import type { Route, ServeContext } from '@faifoapp/ketjs'
import { html, renderToString } from '@faifoapp/ketjs-view'
import { inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { createRfqHref } from '../../order-navigation.ts'
import { crossSite } from '../../request.ts'
import { PURCHASE_WORDS } from '../../words.ts'
import { legacyOrderLink } from '../order/legacy-link.ts'
import { OVERVIEW_PATH } from './paths.ts'
import { overviewAnswer } from './read.ts'
import { purchaseOverviewPageView } from './shell.tsx'

/** The purchase landing page: workflow counts, the approval queue and the demands stock raised. */
export const purchaseOverviewRoute =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET') return text('GET', { status: 405 })
    const legacy = await legacyOrderLink(ctx, url, req)
    if (legacy) return legacy
    if (!(await ctx.allows('purchase.listOrders', url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'purchase_backend.dashboard.title',
      view: purchaseOverviewPageView,
      words: PURCHASE_WORDS,
      prepare: async (_) => {
        const [initial, canCreate] = await Promise.all([
          overviewAnswer(ctx, url, req),
          ctx.allows('purchase.createOrder', url, req),
        ])
        const href = `${url.pathname}${url.search}`
        const island = await ctx.joint(url, req, 'purchase_backend:overview.body', {
          key: href,
          href,
          lang: initial.lang,
          source: inScope(url, `${OVERVIEW_PATH}/overview/read`),
          initial,
          labels: {
            loading: _('backend.relation.loading'),
            loadError: _('backend.collection.failed'),
            offline: _('backend.collection.offline'),
            denied: _('backend.collection.deniedTitle'),
            retry: _('backend.collection.retry'),
          },
        })
        return {
          body: renderToString(html`${island}`),
          createHref: canCreate ? createRfqHref(url) : null,
        }
      },
    })
  }

export const purchaseOverviewRead =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req) || !(await ctx.allows('purchase.listOrders', url, req)))
      return text('Forbidden', { status: 403 })
    return json({ ok: true, value: await overviewAnswer(ctx, url, req) })
  }
