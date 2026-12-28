import { listPageRoute } from '../page-route.ts'
import { valuationPage } from './page.tsx'
import { valuationProps } from './props.ts'
import { valuationDataRoute } from './read.tsx'
import { VALUATION_PATH } from './shared.ts'

export const valuationRoutes = {
  [VALUATION_PATH]: listPageRoute(valuationPage, {
    read: 'stock.listValuation',
    words: ['stock_backend.valuation.'],
    props: valuationProps,
  }),
  [`${VALUATION_PATH}/data`]: valuationDataRoute,
}
