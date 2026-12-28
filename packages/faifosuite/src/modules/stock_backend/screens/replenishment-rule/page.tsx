import { stockRecordPageView } from '../page-view.tsx'

/** A replenishment rule's own page. The `stock.replenishment-page` island renders the rule and its guide. */
export const replenishmentRulePageView = stockRecordPageView({ help: 'stock_backend.replenishment.help' })
