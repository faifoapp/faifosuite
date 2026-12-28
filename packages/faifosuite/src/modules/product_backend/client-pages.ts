import { clientPageDownload, clientPages } from '../../ui/client/client-pages.ts'
import { framedPageRoute, outlineWords, type PageOutline } from '../../ui/framed-page.tsx'
import { downloads } from './client-downloads.ts'
import { productBackHref, productBackTitle } from './navigation.ts'
import { ATTRIBUTE_PATH } from './screens/attributes/paths.ts'
import { attributesPageView } from './screens/attributes/shell.tsx'
import { CATEGORY_PATH } from './screens/categories/paths.ts'
import { categoriesPageView } from './screens/categories/shell.tsx'
import { COMBO_PATH } from './screens/combos/paths.ts'
import { combosPageView } from './screens/combos/shell.tsx'
import { IMPORT_PATH } from './screens/imports/paths.ts'
import { importsPageView } from './screens/imports/shell.tsx'
import { PRODUCT_LIST_PATH } from './screens/list/paths.ts'
import { productsPageView } from './screens/list/shell.tsx'
import { pageTitles } from './screens/page-titles.ts'
import { templatePageView, variantPageView } from './screens/page-shell.tsx'
import { SEARCH_PATH } from './screens/search/paths.ts'
import { searchPageView } from './screens/search/shell.tsx'
import { TAG_PATH } from './screens/tags/paths.ts'
import { tagsPageView } from './screens/tags/shell.tsx'
import { UNIT_PATH } from './screens/units/paths.ts'
import { unitsPageView } from './screens/units/shell.tsx'
import { VARIANT_LIST_PATH } from './screens/variants/paths.ts'
import { variantsPageView } from './screens/variants/shell.tsx'

type Title = keyof typeof pageTitles.vi

const page = framedPageRoute(outlineWords('product_backend', pageTitles))
const named = (title: Title) => `product_backend.${title}`

/** A list whose toolbar, rows and pager are the islands `<prefix>-controls`, `-results` and `-footer`. */
const list = (title: Title, prefix: string, body = `${prefix}-results`): PageOutline => ({
  title: named(title),
  shape: 'list',
  islands: { controls: `${prefix}-controls`, body, footer: `${prefix}-footer` },
})

/** A record is named by its answer: until then the page says which list it belongs to and how to go back. */
const record = (collection: Title, island: string, create?: Title): PageOutline => {
  const title = (url: URL) => named(create && url.pathname.endsWith('/new') ? create : collection)
  return {
    title,
    shape: 'record',
    width: 'wide',
    actions: 'none',
    trail: (url) => {
      const back = productBackHref(url)
      return [{ label: productBackTitle(back), href: back }, { label: title(url) }]
    },
    islands: { body: island },
  }
}

/** The Product pages the client opens, each with the view its server route renders and its outline until then. */
export const productClientPages = clientPages(
  [
    ...downloads.map(clientPageDownload),
    page(
      PRODUCT_LIST_PATH,
      productsPageView,
      list('screen.title', 'product.template-list', 'product.template-list'),
    ),
    page(
      `${PRODUCT_LIST_PATH}/{id}`,
      templatePageView,
      record('screen.title', 'product.template-page', 'create.title'),
      // The list's POST-only bulk command shares the record's pattern.
      { except: [`${PRODUCT_LIST_PATH}/bulk`] },
    ),
    page(
      `${PRODUCT_LIST_PATH}/{id}/variants/{variantId}`,
      variantPageView,
      record('variantList.title', 'product.variant-page'),
    ),
    page(VARIANT_LIST_PATH, variantsPageView, list('variantList.title', 'product.variant')),
    page(UNIT_PATH, unitsPageView, list('uom.title', 'product.uom')),
    page(CATEGORY_PATH, categoriesPageView, list('category.title', 'product.category')),
    page(TAG_PATH, tagsPageView, list('tag.title', 'product.tag')),
    page(ATTRIBUTE_PATH, attributesPageView, list('attributes.title', 'product.attribute')),
    page(COMBO_PATH, combosPageView, list('combo.title', 'product.combo')),
    page(IMPORT_PATH, importsPageView, list('import.title', 'product.import')),
    page(SEARCH_PATH, searchPageView, list('search.title', 'product.search')),
  ],
  'data-product-client-pages-ready',
)
