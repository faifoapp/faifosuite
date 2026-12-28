import { randomUUID } from 'node:crypto'
import { text } from '@faifoapp/ketjs'
import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { inScope } from '../../../../ui/scope.ts'
import { adminClientPage } from '../../../backend/client-page.ts'
import { formRefusal, readForm, seeOther } from '../../../backend/forms.ts'
import type { Req } from '../../../backend/screen.ts'
import { stockRecordHref } from '../../record-navigation.ts'
import { crossSite, markupOf } from '../page-route.ts'
import { transferCreateForm } from '../transfer/form.ts'
import { transfersPageView } from './page.tsx'
import { transferQueueTitle } from './queue-title.ts'
import { TRANSFERS_PATH } from './paths.ts'
import { transferListProps } from './props.ts'
import { transferListAnswer, transferListRead } from './read.ts'

/** The sidebar label of each kind's queue, which heads the list opened on it (K21). */
const createTransfer = async (ctx: ServeContext, url: URL, req: Req) => {
  if (crossSite(req)) return text('Forbidden', { status: 403 })
  const form = await readForm(req)
  const id = randomUUID()
  const values = formRefusal(ctx.translate(ctx.localeOf(url, req))).check(transferCreateForm, {
    name: form.name || id,
    pickingTypeId: form.pickingTypeId,
    scheduledDate: form.scheduledDate,
  })
  const result = values ? await ctx.call('stock.createPicking', { id, ...values }, url, req) : null
  return seeOther(
    inScope(
      url,
      (result as { ok?: boolean } | null)?.ok ? `${TRANSFERS_PATH}/${id}` : `${TRANSFERS_PATH}?invalid=1`,
    ),
  )
}

/** Opened on one kind's queue, the list is headed by that queue's name (K21). */
const queueTitle = (_: Translator, url: URL): string | undefined => {
  const title = transferQueueTitle(url)
  return title && _(`stock_backend.${title}`)
}

const transfers =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method === 'POST') return createTransfer(ctx, url, req)
    if (req.method !== 'GET') return text('GET or POST', { status: 405 })
    return adminClientPage(ctx, url, req, {
      title:
        queueTitle(ctx.translate(ctx.localeOf(url, req)), url) ??
        ctx.translate(ctx.localeOf(url, req))('stock_backend.transfers'),
      translate: false,
      words: [
        'stock_backend.transfer',
        'stock_backend.scheduled',
        'stock_backend.action.',
        'stock_backend.state.',
      ],
      view: transfersPageView,
      prepare: async (_) => {
        const [initial, bulk, canCreate, workspace] = await Promise.all([
          transferListAnswer(ctx, url, req, url),
          ctx.allows('stock.reservePickings', url, req),
          ctx.allows('stock.createPicking', url, req),
          ctx.joint(url, req, 'stock_backend:transfer.workspace', {}),
        ])
        return {
          list: transferListProps(
            _,
            initial,
            inScope(url, `${TRANSFERS_PATH}/read`),
            inScope(url, `${TRANSFERS_PATH}/__id__`).replace('__id__', '{id}'),
            bulk,
          ),
          workspace: markupOf(workspace),
          title: queueTitle(_, url),
          createHref: canCreate ? stockRecordHref(url, TRANSFERS_PATH, null, true) : null,
          selection: bulk
            ? {
                formId: 'stock-transfer-bulk',
                action: inScope(url, `${TRANSFERS_PATH}/bulk`),
                hidden: { returnTo: initial.href },
                actions: [{ id: 'reserve', label: _('stock_backend.action.assign') }],
              }
            : null,
        }
      },
    })
  }

const reserveSelected =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'POST') return text('POST', { status: 405 })
    if (crossSite(req)) return text('Forbidden', { status: 403 })
    const form = await readForm(req)
    const ids = Object.keys(form)
      .filter((key) => key.startsWith('selected.'))
      .map((key) => key.slice('selected.'.length))
      .filter(Boolean)
    const fallback = inScope(url, TRANSFERS_PATH)
    const requested = new URL(form.returnTo || fallback, 'http://ket.local')
    const returnTo =
      requested.pathname === TRANSFERS_PATH ? `${requested.pathname}${requested.search}` : fallback
    if (!ids.length) return seeOther(returnTo)
    if (form.action !== 'reserve') return text('Unknown bulk action', { status: 400 })
    const result = (await ctx.call('stock.reservePickings', { ids }, url, req)) as { ok?: boolean }
    if (result.ok === false) return text('Invalid bulk selection', { status: 400 })
    return seeOther(returnTo)
  }

export const transfersRoutes = {
  [TRANSFERS_PATH]: transfers,
  [`${TRANSFERS_PATH}/read`]: transferListRead,
  [`${TRANSFERS_PATH}/bulk`]: reserveSelected,
}
