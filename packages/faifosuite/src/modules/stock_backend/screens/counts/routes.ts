import { stockRecordHref } from '../../record-navigation.ts'
import { listPageRoute } from '../page-route.ts'
import { countsPage } from './page.tsx'
import { countsProps } from './props.ts'
import { countsDataRoute } from './read.tsx'
import { COUNTS_PATH } from './shared.ts'

export const countsRoutes = {
  [COUNTS_PATH]: listPageRoute(countsPage, {
    read: 'stock.listCountSessions',
    words: ['stock_backend.count.'],
    props: countsProps,
    createHref: async (url, may) =>
      (await may('stock.startCountSession')) ? stockRecordHref(url, COUNTS_PATH, null, true) : null,
  }),
  [`${COUNTS_PATH}/data`]: countsDataRoute,
}
