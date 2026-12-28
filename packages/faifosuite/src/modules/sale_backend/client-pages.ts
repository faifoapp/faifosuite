import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords, type PageOutline } from '../../ui/framed-page.tsx'
import { SALES_PAGES_READY } from './record/routes.ts'
import { configurationPageView } from './screens/configuration/shell.tsx'
import { ANALYSIS_PATH } from './screens/analysis/paths.ts'
import { analysisPageView } from './screens/analysis/page.ts'
import { catalogueScreen } from './screens/catalogue/shell.tsx'
import { actionPage } from './screens/collections/action/page.tsx'
import { COLLECTION_PATH } from './screens/collections/paths.ts'
import { proofPage } from './screens/collections/proof/page.tsx'
import { collectionsPageView } from './screens/collections/workspace/shell.tsx'
import { CUSTOMER_ROUTE, LIST_PATH as CUSTOMERS_PATH } from './screens/customers/paths.ts'
import { customerRecordScreen } from './screens/customers/record/shell.tsx'
import { customersScreen } from './screens/customers/list/shell.tsx'
import { INVOICE_ROUTE, invoicePageView } from './screens/invoice/page.tsx'
import { orderPageView } from './screens/order/shell.tsx'
import { ordersFrame } from './screens/orders/frame.ts'
import { ORDERS_PATH } from './screens/orders/paths.ts'
import { ordersPageView } from './screens/orders/shell.tsx'
import { orderListWords } from './screens/orders/words.ts'
import { OVERVIEW_PATH } from './screens/overview/paths.ts'
import { overviewPageView } from './screens/overview/shell.tsx'
import { collectionActionTitles, pageTitles, type CollectionPage } from './screens/page-titles.ts'
import { paymentMethodsPageView } from './screens/payment-methods/page.tsx'
import { PAYMENT_METHOD_PATH } from './screens/payment-methods/paths.ts'
import { paymentDecisionPage } from './screens/payment-reconciliation/decision/page.tsx'
import { paymentQueuePage } from './screens/payment-reconciliation/queue/page.tsx'
import { RECONCILIATION_PATH } from './screens/payment-reconciliation/paths.ts'
import { POLICY_PATH } from './screens/policies/paths.ts'
import { policiesPageView } from './screens/policies/shell.tsx'
import { quotationsFrame } from './screens/quotations/frame.ts'
import { QUOTATIONS_PATH } from './screens/quotations/paths.ts'
import { quotationsPageView } from './screens/quotations/shell.tsx'
import { quotationListWords } from './screens/quotations/words.ts'
import { TAG_PATH } from './screens/tags/paths.ts'
import { tagsPageView } from './screens/tags/shell.tsx'
import { TEAM_PATH } from './screens/teams/paths.ts'
import { teamsPageView } from './screens/teams/shell.tsx'

/** The titles of the two lists that draw a frame of their own come with their words. */
const titlesIn = (lang: 'vi' | 'en') => ({
  ...pageTitles[lang],
  'orders.title': orderListWords[lang]['orders.title'],
  'quotations.title': quotationListWords[lang]['quotations.title'],
})
const titles = { vi: titlesIn('vi'), en: titlesIn('en') }
type Title = keyof typeof titles.vi

const page = framedPageRoute(outlineWords('sale_backend', titles))
const named = (title: Title) => `sale_backend.${title}`

/** A list, with the prefix of the islands that read its rows when it has them. */
const list = (title: Title, prefix?: string): PageOutline => ({
  title: named(title),
  shape: 'list',
  ...(prefix
    ? { islands: { controls: `${prefix}-controls`, body: `${prefix}-results`, footer: `${prefix}-footer` } }
    : {}),
})

const board = (title: Title, island: string): PageOutline => ({
  title: named(title),
  shape: 'board',
  islands: { body: island },
})

/** A record is named by its answer: until then the page says which list it belongs to. */
const record = (collection: Title, island?: string, create?: Title): PageOutline => ({
  title: (url) => named(create && url.pathname.endsWith('/new') ? create : collection),
  shape: 'record',
  ...(island ? { islands: { body: island } } : {}),
})

/** A collection command's page is named by the command in its address. */
const collectionActionTitle = (url: URL) => {
  const action = url.pathname.split('/').pop() ?? ''
  return named(
    Object.hasOwn(collectionActionTitles, action)
      ? `collection.${action as CollectionPage}`
      : 'collection.title',
  )
}

/** The Sales pages the client opens, each with the view its server route renders and its frame until then. */
export const salesClientPages = clientPages(
  [
    page(OVERVIEW_PATH, overviewPageView, board('dashboard.title', 'sale.overview')),
    clientPageRoute(ORDERS_PATH, ordersPageView, { frame: ordersFrame }),
    page(`${ORDERS_PATH}/{id}`, orderPageView, {
      ...record('orders.title', 'sale.order-page'),
      actions: 'none',
      namedByRow: true,
    }),
    clientPageRoute(QUOTATIONS_PATH, quotationsPageView, { frame: quotationsFrame }),
    page(`${QUOTATIONS_PATH}/{id}`, orderPageView, {
      ...record('quotations.title', 'sale.order-page', 'quotation.create.title'),
      actions: 'none',
      namedByRow: true,
    }),
    page('/admin/sales/catalogue/{id}', catalogueScreen, list('catalogue.title')),
    page(CUSTOMERS_PATH, customersScreen, list('customers.title', 'sale.customer-list')),
    page(CUSTOMER_ROUTE, customerRecordScreen, record('customers.title', undefined, 'customers.new')),
    page(COLLECTION_PATH, collectionsPageView, board('collection.title', 'sale.collections')),
    page(`${COLLECTION_PATH}/{action}`, actionPage, { title: collectionActionTitle, shape: 'record' }),
    page(`${COLLECTION_PATH}/{id}/proof`, proofPage, record('collection.uploadProof')),
    page(INVOICE_ROUTE, invoicePageView, { ...record('orders.title'), width: 'wide' }),
    page(RECONCILIATION_PATH, paymentQueuePage, list('orderPayments.reconcileTitle')),
    page(`${RECONCILIATION_PATH}/{id}/reconcile`, paymentDecisionPage, record('orderPayments.reconcile')),
    page(`${RECONCILIATION_PATH}/{id}/reject`, paymentDecisionPage, record('orderPayments.reject')),
    page(ANALYSIS_PATH, analysisPageView, {
      title: (url) => named(url.searchParams.get('templateId') ? 'analysis.title' : 'report.analysis'),
      shape: 'board',
    }),
    page(
      '/admin/sales/configuration',
      configurationPageView,
      record('configuration.title', 'sale.configuration-page'),
    ),
    page(PAYMENT_METHOD_PATH, paymentMethodsPageView, list('paymentMethod.title')),
    page(POLICY_PATH, policiesPageView, list('policy.title', 'sale.policy')),
    page(TAG_PATH, tagsPageView, list('tag.title', 'sale.tag')),
    page(TEAM_PATH, teamsPageView, list('team.title', 'sale.team')),
  ],
  SALES_PAGES_READY,
)
