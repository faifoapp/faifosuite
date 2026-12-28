import { clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords, type PageOutline } from '../../ui/framed-page.tsx'
import { dashboardPageView } from './screens/dashboard/page.tsx'
import { ledgerPageView } from './screens/ledger/page.tsx'
import { membershipsPageView } from './screens/memberships/page.tsx'
import { orderLoyaltyPageView } from './screens/order/page.tsx'
import { pageTitles } from './screens/page-titles.ts'
import { newProgramPageView } from './screens/program-new/page.tsx'
import { programPageView } from './screens/program/page.tsx'
import { programsPageView } from './screens/programs/page.tsx'
import { tiersPageView } from './screens/tiers/page.tsx'
import { walletPageView } from './screens/wallet/page.tsx'
import { walletsPageView } from './screens/wallets/page.tsx'

const page = framedPageRoute(outlineWords('loyalty_backend', pageTitles))
const outline = (title: keyof typeof pageTitles.vi, shape: PageOutline['shape']): PageOutline => ({
  title: `loyalty_backend.${title}`,
  shape,
})

/**
 * The loyalty pages the client opens, each with the view its server route renders and the outline shown
 * until then. A record is named by its answer, so its outline says which list it belongs to. The first
 * match wins.
 */
export const loyaltyClientPages = clientPages(
  [
    page('/admin/loyalty', dashboardPageView, outline('dashboard.title', 'board')),
    page('/admin/loyalty/programs', programsPageView, outline('programs.title', 'list')),
    page('/admin/loyalty/programs/new', newProgramPageView, outline('action.createProgram', 'record')),
    page('/admin/loyalty/programs/{id}', programPageView, outline('programs.title', 'record')),
    page('/admin/loyalty/wallets', walletsPageView, outline('wallets.title', 'list')),
    page('/admin/loyalty/wallets/{id}', walletPageView, outline('wallets.title', 'record')),
    page('/admin/loyalty/ledger', ledgerPageView, outline('ledger.title', 'list')),
    page('/admin/loyalty/memberships', membershipsPageView, outline('members.title', 'list')),
    page('/admin/loyalty/tiers', tiersPageView, outline('memberships.title', 'list')),
    page('/admin/loyalty/orders/{channel}/{id}', orderLoyaltyPageView, outline('dashboard.title', 'record')),
  ],
  'data-loyalty-client-pages-ready',
)
