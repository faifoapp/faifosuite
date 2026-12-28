import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords } from '../../ui/framed-page.tsx'
import {
  PURCHASE_LISTS,
  PURCHASE_PAGES_READY,
  purchaseListPath,
  purchaseOrderBack,
  type PurchaseOrderList,
} from './order-navigation.ts'
import { CONFIGURATION_PATH } from './screens/configuration/paths.ts'
import { purchaseConfigurationPageView } from './screens/configuration/shell.tsx'
import { purchaseOrderPageView } from './screens/order/shell.tsx'
import { purchaseListPageView } from './screens/orders/shell.tsx'
import { OVERVIEW_PATH } from './screens/overview/paths.ts'
import { purchaseOverviewPageView } from './screens/overview/shell.tsx'
import { vendorPricePageView } from './screens/vendor-price/shell.tsx'
import { vendorPricesPageView } from './screens/vendor-prices/shell.tsx'
import { vendorPriceCollection } from './vendor-price-navigation.ts'

/** What an order's page says before its answer: its title, and the list its breadcrumb goes back to. */
const words = (lang: 'vi' | 'en', title: string) => ({
  'order.title': title,
  ...Object.fromEntries(Object.entries(PURCHASE_LISTS).map(([path, label]) => [`back.${path}`, label[lang]])),
})
const page = framedPageRoute(
  outlineWords('purchase_backend', { vi: words('vi', 'Mua hàng'), en: words('en', 'Purchase') }),
)
const trail = (list: PurchaseOrderList) => (url: URL) => {
  const href = purchaseOrderBack(url, list)
  return [{ href, label: `purchase_backend.back.${new URL(href, url).pathname}` }]
}

const LISTS: readonly PurchaseOrderList[] = ['rfqs', 'orders']

/** The Purchase pages the client opens, each with the view its server route renders. */
export const purchaseClientPages = clientPages(
  [
    clientPageRoute(OVERVIEW_PATH, purchaseOverviewPageView),
    ...LISTS.flatMap((list) => {
      const path = purchaseListPath(list)
      return [
        clientPageRoute(path, purchaseListPageView),
        page(
          `${path}/{id}`,
          purchaseOrderPageView,
          {
            title: 'purchase_backend.order.title',
            namedByRow: true,
            shape: 'record',
            islands: { body: 'purchase.order-page' },
            actions: 'none',
            trail: trail(list),
          },
          { except: [`${path}/read`] },
        ),
      ]
    }),
    clientPageRoute(vendorPriceCollection, vendorPricesPageView),
    clientPageRoute(`${vendorPriceCollection}/{id}`, vendorPricePageView, {
      except: [`${vendorPriceCollection}/read`],
    }),
    clientPageRoute(CONFIGURATION_PATH, purchaseConfigurationPageView),
  ],
  PURCHASE_PAGES_READY,
)
