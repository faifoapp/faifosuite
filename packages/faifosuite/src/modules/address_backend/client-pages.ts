import { clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords } from '../../ui/framed-page.tsx'
import { countryTitle, pageTitles } from './page-titles.ts'
import { ADDRESSES_PATH } from './paths.ts'
import { catalogsPageView } from './screens/catalogs/page.tsx'
import { countryPageView } from './screens/country/page.tsx'

const page = framedPageRoute(outlineWords('address_backend', pageTitles))

export const addressClientPages = clientPages(
  [
    page(ADDRESSES_PATH, catalogsPageView, { title: 'address_backend.title', shape: 'list' }),
    page(`${ADDRESSES_PATH}/{countryCode}`, countryPageView, {
      title: (url) =>
        countryTitle(decodeURIComponent(url.pathname.split('/').at(-1)!).toUpperCase()) ??
        'address_backend.title',
      shape: 'board',
    }),
  ],
  'data-address-pages-ready',
)
