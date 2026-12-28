import { clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords } from '../../ui/framed-page.tsx'
import {
  BULK_PATH,
  LIST_PATH,
  PARTNER_PAGE_ISLAND,
  PARTNER_ROUTE,
  READ_PATH,
  READY_ATTRIBUTE,
} from './paths.ts'
import { pageTitles } from './screens/page-titles.ts'
import { partnerScreen } from './screens/partner/shell.tsx'
import { partnersScreen } from './screens/partners/shell.tsx'

const page = framedPageRoute(outlineWords('partner_backend', pageTitles))

/** The partner pages the client opens, each with the view its server route renders and the outline shown until then. */
export const partnerClientPages = clientPages(
  [
    page(LIST_PATH, partnersScreen, {
      title: 'partner_backend.screen.title',
      shape: 'list',
      islands: {
        controls: 'backend.row-list-controls',
        body: 'backend.row-list',
        footer: 'backend.row-list-footer',
      },
    }),
    page(
      PARTNER_ROUTE,
      partnerScreen,
      {
        // A partner is named by the answer: until then the page says which list it belongs to.
        title: (url) =>
          url.pathname.endsWith('/new') ? 'partner_backend.create.title' : 'partner_backend.screen.title',
        shape: 'record',
        width: 'wide',
        trail: () => [{ label: 'partner_backend.action.back', href: LIST_PATH }],
        islands: { body: PARTNER_PAGE_ISLAND },
      },
      { except: [READ_PATH, BULK_PATH] },
    ),
  ],
  READY_ATTRIBUTE,
)
