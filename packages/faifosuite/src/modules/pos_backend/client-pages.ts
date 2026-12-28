import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { ORDERS_PATH, OVERVIEW_PATH, SESSIONS_PATH, registerPath } from './navigation.ts'
import { configurationListView } from './screens/configurations/columns.ts'
import { orderListView } from './screens/orders/columns.ts'
import { overviewFrame } from './screens/overview/frame.ts'
import { overviewPageView } from './screens/overview/page.tsx'
import { methodListView } from './screens/payment-methods/columns.ts'
import { registerPageView } from './screens/register/page.tsx'
import { sessionListView } from './screens/sessions/columns.ts'
import { posListFrame, posRecordFrame, registerFrame } from './shared/frames.ts'
import { posListPageView } from './shared/list-screen.tsx'
import type { PosListView } from './shared/list-view.ts'
import { POS_PAGES_READY } from './shared/ready.ts'
import { posRecordPageView } from './shared/record-screen.tsx'

const listPage = (view: PosListView) =>
  clientPageRoute(view.path, posListPageView, { frame: posListFrame(view) })

const recordPage = (
  view: PosListView,
  step: string,
  record: Omit<Parameters<typeof posRecordFrame>[0], 'list'>,
  except?: readonly string[],
) =>
  clientPageRoute(`${view.path}/${step}`, posRecordPageView, {
    except,
    frame: posRecordFrame({
      ...record,
      list: view.path,
    }),
  })

/**
 * The Point of Sale pages the client opens. A record page's server route fills the island host with
 * the record it read; the client mounts the island on the same data, sent with the page.
 */
export const posClientPages = clientPages(
  [
    clientPageRoute(OVERVIEW_PATH, overviewPageView, { frame: overviewFrame }),
    listPage(orderListView),
    recordPage(
      orderListView,
      '{id}',
      { island: 'pos.order', guide: 'order', title: 'pos_backend.record.order', wide: true },
      [`${ORDERS_PATH}/read`],
    ),
    listPage(sessionListView),
    recordPage(sessionListView, 'new', {
      island: 'pos.session-create',
      guide: 'session',
      title: 'pos_backend.action.createSession',
    }),
    recordPage(
      sessionListView,
      '{id}',
      { island: 'pos.session', guide: 'session', title: 'pos_backend.record.session', wide: true },
      [`${SESSIONS_PATH}/read`],
    ),
    clientPageRoute(registerPath('{id}'), registerPageView, { frame: registerFrame }),
    listPage(configurationListView),
    recordPage(configurationListView, 'new', {
      island: 'pos.configuration',
      guide: 'configurations',
      title: 'pos_backend.action.newConfig',
      wide: true,
    }),
    listPage(methodListView),
    recordPage(methodListView, 'new', {
      island: 'pos.method-create',
      guide: 'methods',
      title: 'pos_backend.action.newMethod',
    }),
    recordPage(methodListView, 'link', {
      island: 'pos.method-link',
      guide: 'methods',
      title: 'pos_backend.action.linkMethod',
    }),
  ],
  POS_PAGES_READY,
)
