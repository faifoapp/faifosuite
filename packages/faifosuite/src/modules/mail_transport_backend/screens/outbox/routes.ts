import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { workListProps } from '../../../mail_backend/screens/shared/work-list.ts'
import { crossSite } from '../../../user_backend/request.ts'
import type { CollectionPageData } from '../../../user_backend/screens/collection-page.tsx'
import { deliveryContextPath, OUTBOX_PATH, OUTBOX_READ_PATH } from './paths.ts'
import { outboxList } from './list.ts'
import { deliveryContext, readOutbox } from './read.ts'
import { outboxPageView } from './shell.ts'

const outboxPage =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (req.method === 'POST') {
      // The list's own address still takes the forms it took before its dialogs.
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      const id = form.id ?? ''
      if (form.action === 'retry') await ctx.call('mail_transport.retry', { id }, url, req)
      else if (form.action === 'cancel') await ctx.call('mail_transport.cancel', { id }, url, req)
      else return text('unknown outbox action', { status: 400 })
      return seeOther(`${url.pathname}${url.search}`)
    }
    if (!(await ctx.allows(outboxList.fn, url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'mail_transport_backend.title',
      active: OUTBOX_PATH,
      view: outboxPageView,
      words: ['mail_transport_backend.'],
      prepare: async (_, client): Promise<CollectionPageData> => ({
        list: await workListProps(outboxList, ctx, url, req, _, client),
        createHref: null,
      }),
    })
  }

export const outboxRoutes: Record<string, RouteEntry> = {
  [OUTBOX_PATH]: outboxPage,
  [OUTBOX_READ_PATH]: rowListReadRoute(readOutbox),
  [deliveryContextPath('{id}')]: deliveryContext,
}
