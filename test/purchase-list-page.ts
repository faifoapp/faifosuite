import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import type { Frame } from '../packages/faifosuite/src/ui/index.ts'
import type { RowListProps } from '../packages/faifosuite/src/ui/client/row-list-island.tsx'
import {
  orderListProps,
  orderListRow,
} from '../packages/faifosuite/src/modules/purchase_backend/screens/orders/props.ts'
import { purchaseListPageView } from '../packages/faifosuite/src/modules/purchase_backend/screens/orders/shell.tsx'
import { vendorPriceListProps } from '../packages/faifosuite/src/modules/purchase_backend/screens/vendor-prices/props.ts'
import { vendorPricesPageView } from '../packages/faifosuite/src/modules/purchase_backend/screens/vendor-prices/shell.tsx'
import type { VendorPricesPageData } from '../packages/faifosuite/src/modules/purchase_backend/screens/vendor-prices/shell.tsx'

const plain = (html: string) => html.replace(/<!--k\[?-->/g, '')

/** One page of a purchase list as its read answers it. */
export const answer = (href: string, rows: Record<string, unknown>[]): RowListProps['initial'] => ({
  query: { q: '', page: 1 },
  href,
  total: rows.length,
  page: 1,
  pages: 1,
  pageSize: 30,
  rows: rows as never,
  groups: null,
  counts: {},
  isEmpty: !rows.length,
  sort: {},
  sorted: null,
  previous: null,
  next: null,
  clear: href,
})

/** A search bar with nothing applied. */
const bar = {
  name: 'filter',
  query: '',
  facets: [],
  filters: [],
  groupBy: [],
  favorites: [],
  customFilterFields: [],
  labels: {},
} as never

/** The requests or orders page a client view renders, with these orders already read. */
export const purchaseListHtml = (
  _: Translator,
  list: 'rfqs' | 'orders',
  orders: Record<string, unknown>[],
  options: { frame?: Frame; createHref?: string | null } = {},
) => {
  const path = `/admin/purchase/${list}`
  return plain(
    renderToString(
      purchaseListPageView(_, options.frame ?? {}, {
        list,
        rows: {
          ...orderListProps(_, list, {
            href: `${path}?lang=vi`,
            read: `${path}/read?lang=vi`,
            page: `${path}/{id}?lang=vi`,
            bar,
            createHref: options.createHref ?? null,
          }),
          initial: answer(
            path,
            orders.map((row) => orderListRow(_, row)),
          ),
        },
      }),
    ),
  )
}

export const vendorPricesHtml = (
  _: Translator,
  rows: Record<string, unknown>[],
  {
    headerLinks = [],
    ...data
  }: Partial<VendorPricesPageData> & {
    headerLinks?: NonNullable<RowListProps['headerLinks']>
  } = {},
) => {
  const path = '/admin/purchase/vendor-pricelists'
  return plain(
    renderToString(
      vendorPricesPageView(
        _,
        {},
        {
          rows: {
            ...vendorPriceListProps(_, {
              href: path,
              read: `${path}/read`,
              page: `${path}/{id}`,
              bar,
              headerLinks,
            }),
            initial: answer(path, rows),
          },
          policy: null,
          invalid: null,
          setup: { pickingTypes: 1, vendors: 1 },
          ...data,
        },
      ),
    ),
  )
}
