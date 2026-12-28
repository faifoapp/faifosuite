import { clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords, type PageOutline } from '../../ui/framed-page.tsx'
import { hospitalityCollectionView } from '../hospitality_core/screens/collection-view.ts'
import { hospitalityPageView } from '../hospitality_core/screens/page-view.tsx'
import { billingBookView } from './screens/billing-book-view.ts'
import { pageTitles } from './screens/page-titles.ts'

const page = framedPageRoute(outlineWords('hospitality_billing', pageTitles))

const list = (title: keyof typeof pageTitles.vi, prefix: string, footer = false): PageOutline => ({
  title: `hospitality_billing.${title}`,
  shape: 'list',
  islands: {
    controls: `${prefix}-controls`,
    body: `${prefix}-results`,
    ...(footer ? { footer: `${prefix}-footer` } : {}),
  },
})

/** The billing pages the client opens, each with the view its server route renders. */
export const hospitalityBillingClientPages = clientPages(
  [
    page(
      '/admin/hospitality/billing',
      hospitalityPageView(billingBookView),
      list('screen.title', 'hospitality.billing', true),
    ),
    page(
      '/admin/hospitality/billing/rules',
      hospitalityPageView(hospitalityCollectionView),
      list('chargeRules.title', 'hospitality.collection'),
    ),
  ],
  'data-hospitality-billing-client-pages-ready',
)
