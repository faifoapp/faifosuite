import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { inboxFrame } from './screens/inbox/frame.ts'
import { INBOX_PATH } from './screens/inbox/paths.ts'
import { inboxPageView } from './screens/inbox/shell.tsx'

export const mailClientPages = clientPages(
  [clientPageRoute(INBOX_PATH, inboxPageView, { frame: inboxFrame })],
  'data-mail-pages-ready',
)
