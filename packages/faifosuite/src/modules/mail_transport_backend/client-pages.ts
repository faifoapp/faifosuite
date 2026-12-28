import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { outboxFrame } from './screens/outbox/frame.ts'
import { OUTBOX_PATH } from './screens/outbox/paths.ts'
import { outboxPageView } from './screens/outbox/shell.ts'

export const mailTransportClientPages = clientPages(
  [clientPageRoute(OUTBOX_PATH, outboxPageView, { frame: outboxFrame })],
  'data-outbox-pages-ready',
)
