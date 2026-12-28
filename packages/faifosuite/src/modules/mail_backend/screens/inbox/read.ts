import { instant, words } from '../shared/format.ts'
import { readWorkList, workListContext } from '../shared/work-list.ts'
import { notificationTitle } from './components/columns.ts'
import { inboxList } from './list.ts'
import type { NotificationModalData } from './types.ts'
import { inScope } from '../../../../ui/scope.ts'

export const readInbox = readWorkList(inboxList)

export const notificationContext = workListContext<NotificationModalData>(
  inboxList,
  ['mail_backend.'],
  async (row, own) => ({
    record: {
      id: words(row, 'id'),
      title: notificationTitle(own._, row),
      body: words(row, 'body'),
      kind: words(row, 'kind'),
      target: words(row, 'targetName'),
      href: row.targetHref ? inScope(own.url, words(row, 'targetHref')) : null,
      at: instant(own, row.createdAt),
      read: row.readAt != null,
    },
    permissions: {
      read: row.readAt == null && (await own.ctx.allows('mail.markInboxRead', own.url, own.req)) === true,
    },
  }),
)
