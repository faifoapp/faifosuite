import { stockRecordHref } from '../../record-navigation.ts'
import { listPageRoute } from '../page-route.ts'
import { scrapsPage } from './page.tsx'
import { scrapsProps } from './props.ts'
import { scrapsDataRoute } from './read.tsx'
import { SCRAPS_PATH } from './shared.ts'

export const scrapsRoutes = {
  [SCRAPS_PATH]: listPageRoute(scrapsPage, {
    read: 'stock.listScraps',
    words: ['stock_backend.scrap.', 'stock_backend.action.'],
    props: scrapsProps,
    createHref: async (url, may) =>
      (await may('stock.saveScrap')) ? stockRecordHref(url, SCRAPS_PATH, null, true) : null,
  }),
  [`${SCRAPS_PATH}/data`]: scrapsDataRoute,
}
