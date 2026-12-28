import { inScope } from '../../../../ui/scope.ts'
import { listPageRoute } from '../page-route.ts'
import { landedCostsPage } from './page.tsx'
import { landedCostsProps } from './props.ts'
import { landedCostsDataRoute } from './read.tsx'
import { LANDED_COSTS_PATH } from './shared.ts'

export const landedCostsRoutes = {
  [LANDED_COSTS_PATH]: listPageRoute(landedCostsPage, {
    read: 'stock.listLandedCosts',
    words: ['stock_backend.landedCost.', 'stock_backend.action.'],
    props: landedCostsProps,
    createHref: async (url, may) =>
      (await may('stock.saveLandedCost')) ? inScope(url, `${LANDED_COSTS_PATH}/new`) : null,
  }),
  [`${LANDED_COSTS_PATH}/data`]: landedCostsDataRoute,
}
