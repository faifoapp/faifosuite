import { islandListView } from '../../hospitality_core/screens/island-list-page.tsx'
import { billingBookControls, billingBookFooter, billingBookResults } from '../collections/billing-book.tsx'

/** The billing list, as the browser and the server both draw it. */
export const billingBookView = islandListView('hospitality.billing', {
  controls: billingBookControls,
  results: billingBookResults,
  footer: billingBookFooter,
})
