import { defineIsland, each, html, signal } from '@faifoapp/ketjs-view'
import { createChatterView, createInboxIndicatorView } from '../../ui/client/mail-view.mjs'
import { defineRecordModalIsland } from '../../ui/record-islands.tsx'
import { markAllRead, type MarkAllProps } from './screens/inbox/mark-all.tsx'
import { NOTIFICATION_KIND } from './screens/inbox/paths.ts'

const runtime = { each, html, signal }

type ChatterProps = { resModel: string; resId: string; lang?: string }
type InboxIndicatorProps = { lang?: string }

export const islands = {
  'mail.notification-modal': defineRecordModalIsland({
    kind: NOTIFICATION_KIND,
    client: 'mail-notification-modal.mjs',
    export: 'notificationModal',
  }),
  'mail.mark-all': defineIsland<MarkAllProps>()({
    props: { label: 'text', failed: 'text' },
    key: [],
    client: 'mail-mark-all.mjs',
    export: 'markAllRead',
    view: markAllRead,
  }),
  'mail.chatter': defineIsland<ChatterProps>()({
    props: { resModel: 'text', resId: 'id', lang: 'text?' },
    key: ['resModel', 'resId'],
    client: 'mail-bundle.mjs',
    export: 'chatter',
    view: (props) => createChatterView(runtime, props),
  }),
  'mail.inbox-indicator': defineIsland<InboxIndicatorProps>()({
    props: { lang: 'text?' },
    key: [],
    client: 'mail-bundle.mjs',
    export: 'inboxIndicator',
    view: (props) => createInboxIndicatorView(runtime, props),
  }),
}
