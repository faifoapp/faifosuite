import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseListState } from '@faifoapp/ketjs'
import { listSearchFilterConfig } from '../packages/faifosuite/src/modules/backend/search-filter.ts'
import { listLabels } from '../packages/faifosuite/src/modules/pricing_backend/screens/pricelists/read.ts'
import { pricelistListSearch } from '../packages/faifosuite/src/modules/pricing_backend/search.ts'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { pricelistDetailScreen } from '../packages/faifosuite/src/modules/pricing_backend/screens/pricelist/form-page.tsx'
import { pricelistCreateModal } from '../packages/faifosuite/src/modules/pricing_backend/screens/pricelists/components/create.tsx'
import { pricelistsScreen } from '../packages/faifosuite/src/modules/pricing_backend/screens/pricelists/shell.tsx'

const translate = ((key: string) => key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = () => true

test('pricelist collection uses ListPage and route-owned navigation', () => {
  const html = renderToString(
    pricelistsScreen(
      translate,
      {},
      {
        props: {
          key: 'test-list',
          source: '/admin/pricing/pricelists/read?lang=en',
          query: { href: '/admin/pricing/pricelists?lang=en', q: '', page: 1, pageSize: 50 },
          labels: listLabels(translate),
          search: listSearchFilterConfig(translate, {
            name: 'pricing-pricelist-filter',
            bodyId: 'pricing-pricelist-list',
            spec: pricelistListSearch,
            state: parseListState(pricelistListSearch, new URL('http://local/admin/pricing/pricelists'))
              .state,
            favorites: [],
            functions: { apply: 'pricing_backend.applySearchFilter' },
          }),
        },
        canCreate: true,
      },
    ),
  )
  assert.match(html, /data-ui="list-page"/)
  assert.match(html, /pricing.list-create/)
  assert.match(html, /pricing.list-controls/)
  assert.match(html, /pricing.list-results/)
  assert.match(html, /pricing.list-footer/)
  assert.doesNotMatch(html, /data-row-href=/)
  assert.match(html, /href="\/admin\/pricing\/pricelists\?lang=en&amp;create=1"/)
})

test('pricelist create is a URL-addressable modal with stable identity', () => {
  const html = renderToString(
    pricelistCreateModal(translate, {
      action: '/admin/pricing/pricelists?lang=en&create=1',
      closeHref: '/admin/pricing/pricelists?lang=en',
      values: { id: 'draft-id', name: 'Retail', sequence: 5 },
      errors: ['name: invalid'],
    }),
  )
  assert.match(html, /data-ui="modal-layer"(?: class="[^"]*")? data-route-modal="true"/)
  assert.match(html, /name="id" value="draft-id"/)
  assert.match(html, /name="action" value="create"/)
  assert.match(html, /name="name"[^>]*value="Retail"/)
})

test('pricelist detail uses FormPage and preserves rejected rule values', () => {
  const html = renderToString(
    pricelistDetailScreen(
      translate,
      {},
      {
        action: '/admin/pricing/pricelists/retail%2Fa?lang=en',
        cancelHref: '/admin/pricing/pricelists?lang=en',
        values: { id: 'retail/a', name: 'Retail', currency: 'VND', sequence: 16, active: true },
        items: [],
        itemValues: {
          id: 'rule-id',
          appliedOn: '3_global',
          minQuantity: '-1',
          base: 'list_price',
          computePrice: 'fixed',
        },
        itemErrors: ['minQuantity: invalid'],
      },
    ),
  )
  assert.match(html, /data-ui="form-page"(?: class="[^"]*")? data-scope="pricelist-detail-page"/)
  assert.match(html, /form="pricelist-settings-form"/)
  assert.match(html, /name="action" value="save-pricelist"/)
  assert.match(html, /name="action" value="add-item"/)
  assert.match(html, /name="id" value="rule-id"/)
  assert.match(html, /name="minQuantity"[^>]*value="-1"/)
})
