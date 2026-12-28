import { clientPageRoute, clientPages } from '../../ui/client/client-pages.ts'
import { LIST_PATH } from './screens/pricelists/query.ts'
import { pricelistPageView } from './screens/pricelist/shell.tsx'
import { pricelistsPageView } from './screens/pricelists/shell.tsx'

/** The Pricing pages the client opens, each with the view its server route renders. */
export const pricingClientPages = clientPages(
  [
    clientPageRoute(LIST_PATH, pricelistsPageView),
    clientPageRoute(`${LIST_PATH}/{id}`, pricelistPageView, { except: [`${LIST_PATH}/read`] }),
  ],
  'data-pricing-client-pages-ready',
)
