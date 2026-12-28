import { text } from '@faifoapp/ketjs'
import type { Route, Row, ServeContext } from '@faifoapp/ketjs'
import { html, renderToString } from '@faifoapp/ketjs-view'
import { adminClientPage } from '../../../backend/client-page.ts'
import { optionalRead } from '../../../backend/optional-read.ts'
import { purchaseOrderPresentation } from './context.ts'
import { purchaseListPath, purchaseOrderBack } from '../../order-navigation.ts'
import { PURCHASE_WORDS } from '../../words.ts'
import { purchaseOrderPreview } from './cache.ts'
import { purchaseOrderPageView } from './shell.tsx'

const previewOf = async (ctx: ServeContext, url: URL, req: Parameters<Route>[1], order: Row) => {
  const [presentation, partners] = await Promise.all([
    purchaseOrderPresentation(ctx, url, req, order),
    optionalRead<Row[]>(ctx, 'partner.listPartners', { ids: [order.partnerId] }, url, req, []),
  ])
  return purchaseOrderPreview({
    data: {
      record: {
        ...order,
        lines: presentation.lines,
        pickings: (order.pickings as Row[]) ?? [],
        bills: (order.bills as Row[]) ?? [],
        display: presentation.display,
        partnerName: partners.find((row) => row.id === order.partnerId)?.name ?? order.partnerId,
      },
      lang: presentation.lang,
      permissions: {},
      choices: {},
      draftId: '',
    },
    messages: Object.fromEntries(
      Object.entries(presentation.messages).map(([key, message]) => [
        key,
        typeof message === 'string' ? message : presentation.translator(key),
      ]),
    ),
  })
}

export const purchaseOrderPageRoute = async (
  ctx: ServeContext,
  url: URL,
  req: Parameters<Route>[1],
  id: string,
) => {
  const list = url.pathname.startsWith('/admin/purchase/orders/') ? 'orders' : 'rfqs'
  const creating = id === 'new' && list === 'rfqs'
  if (!(await ctx.allows(creating ? 'purchase.createOrder' : 'purchase.getOrder', url, req)))
    return text('Forbidden', { status: 403 })
  const order = creating ? null : ((await ctx.call('purchase.getOrder', { id }, url, req)) as Row | null)
  if (!creating && !order) return text('Not found', { status: 404 })
  const lang = ctx.localeOf(url, req)
  const _ = ctx.translate(lang)
  const title = order ? String(order.name) : _('purchase_backend.action.createRfq')
  const back = purchaseOrderBack(url, list)
  const dialog = url.searchParams.get('dialog')
  const preview = order ? await previewOf(ctx, url, req, order) : null
  return adminClientPage(ctx, url, req, {
    title,
    translate: false,
    active: purchaseListPath(list),
    view: purchaseOrderPageView,
    words: PURCHASE_WORDS,
    prepare: async () => {
      const island = await ctx.joint(url, req, 'purchase_backend:order.page', {
        id,
        href: `${url.pathname}${url.search}${url.hash}`,
        title,
        loading: _('backend.relation.loading'),
        width: 'wide',
        back,
        ...(preview ? { preview } : {}),
        dialog: dialog ?? '',
      })
      return { title, island: renderToString(html`${island}`) }
    },
  })
}
