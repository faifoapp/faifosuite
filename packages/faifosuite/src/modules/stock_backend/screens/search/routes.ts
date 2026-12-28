import { listPageRoute } from '../page-route.ts'
import { stockSearchPage } from './page.tsx'
import { stockSearchProps } from './props.ts'
import { SEARCH_PATH } from './shared.ts'

export const searchRoutes = {
  [SEARCH_PATH]: listPageRoute(stockSearchPage, {
    read: 'stock_backend.searchStock',
    words: ['stock_backend.search.'],
    props: stockSearchProps,
  }),
}
