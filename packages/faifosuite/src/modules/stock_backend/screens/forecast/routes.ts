import { listPageRoute } from '../page-route.ts'
import { forecastPage } from './page.tsx'
import { forecastProps } from './props.ts'
import { forecastDataRoute } from './read.tsx'
import { FORECAST_PATH } from './shared.ts'

/** K40: the forecast list and its paged read. */
export const forecastRoutes = {
  [FORECAST_PATH]: listPageRoute(forecastPage, {
    read: 'stock.getForecastCollection',
    words: ['stock_backend.forecast'],
    props: forecastProps,
  }),
  [`${FORECAST_PATH}/data`]: forecastDataRoute,
}
