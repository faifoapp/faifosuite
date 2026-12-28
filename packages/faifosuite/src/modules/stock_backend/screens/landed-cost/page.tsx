import { LandedCostHelp } from '../landed-costs/components/help.tsx'
import { stockRecordPageView } from '../page-view.tsx'

/** A landed cost's own page. Its guide sits in the content slot, as on a transfer's page. */
export const landedCostPageView = stockRecordPageView({
  help: 'stock_backend.landedCost.help',
  guide: (lang) => <LandedCostHelp lang={lang} />,
  locked: {
    page: 'stock_backend.landedCost.title',
    title: 'stock_backend.landedCost.locked',
    message: 'stock_backend.landedCost.lockedHint',
  },
})
