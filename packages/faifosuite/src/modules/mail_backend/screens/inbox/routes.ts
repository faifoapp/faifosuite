import { text } from '@faifoapp/ketjs'
import type { Route, RouteEntry, ServeContext } from '@faifoapp/ketjs'
import { adminClientPage } from '../../../backend/client-page.ts'
import { readForm, seeOther } from '../../../backend/forms.ts'
import { rowListReadRoute } from '../../../backend/row-list-islands.ts'
import { crossSite } from '../../../user_backend/request.ts'
import { workListProps } from '../shared/work-list.ts'
import { INBOX_PATH, INBOX_READ_PATH, notificationContextPath } from './paths.ts'
import { inboxList } from './list.ts'
import { notificationContext, readInbox } from './read.ts'
import { inboxPageView } from './shell.tsx'
import type { InboxPageData } from './types.ts'

const inboxPage =
  (ctx: ServeContext): Route =>
  async (url, req) => {
    if (req.method !== 'GET' && req.method !== 'POST') return text('GET or POST', { status: 405 })
    if (req.method === 'POST') {
      // The list's own address still takes the forms it took before its dialogs.
      if (crossSite(req)) return text('Forbidden', { status: 403 })
      const form = await readForm(req)
      const readAt = new Date().toISOString()
      if (form.action === 'readAll') await ctx.call('mail.markAllInboxRead', { readAt }, url, req)
      else if (!form.action || form.action === 'read')
        await ctx.call('mail.markInboxRead', { id: form.id ?? '', readAt }, url, req)
      else return text('unknown inbox action', { status: 400 })
      return seeOther(`${url.pathname}${url.search}`)
    }
    if (!(await ctx.allows(inboxList.fn, url, req))) return text('Forbidden', { status: 403 })
    return adminClientPage(ctx, url, req, {
      title: 'mail_backend.inbox.title',
      active: INBOX_PATH,
      view: inboxPageView,
      words: ['mail_backend.'],
      prepare: async (_, client): Promise<InboxPageData> => {
        const [list, all] = await Promise.all([
          workListProps(inboxList, ctx, url, req, _, client),
          ctx.allows('mail.markAllInboxRead', url, req),
        ])
        return {
          list,
          markAll: all
            ? { label: _('mail_backend.action.markAll'), failed: _('mail_backend.action.markAllFailed') }
            : null,
        }
      },
    })
  }

export const inboxRoutes: Record<string, RouteEntry> = {
  [INBOX_PATH]: inboxPage,
  [INBOX_READ_PATH]: rowListReadRoute(readInbox),
  [notificationContextPath('{id}')]: notificationContext,
}
