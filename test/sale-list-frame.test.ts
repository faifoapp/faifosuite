// The quotations and orders pages between the click and their answer (screens/*/frame.ts): the page's own
// view with its headings in both languages, and nothing the server has not confirmed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToString } from '@faifoapp/ketjs-view'
import { translator } from '@faifoapp/ketjs-view/i18n'
import type { ClientPageFrameOf, ClientPageView } from '../packages/faifosuite/src/ui/client-page.ts'
import { ordersFrame } from '../packages/faifosuite/src/modules/sale_backend/screens/orders/frame.ts'
import { ordersPageView } from '../packages/faifosuite/src/modules/sale_backend/screens/orders/shell.tsx'
import { quotationsFrame } from '../packages/faifosuite/src/modules/sale_backend/screens/quotations/frame.ts'
import { quotationsPageView } from '../packages/faifosuite/src/modules/sale_backend/screens/quotations/shell.tsx'

const drawn = <Data>(
  frame: ClientPageFrameOf<Data>,
  view: ClientPageView<Data>,
  href: string,
  lang: string,
  last?: Data,
) => {
  const _ = translator(frame.words, lang, { fallback: 'vi' })
  const data = frame.data(_, new URL(href, 'http://ket.local'), last)
  const markup = renderToString(view(_, { navigation: true }, data))
  const content = markup.split('data-ket-slot="backend.content">')[1]!
  // The closed dialogs (filters, Help) are not part of what stands on screen.
  return { data, content: content.replace(/<dialog\b[\s\S]*?<\/dialog>/g, '') }
}

const headings = {
  quotations: { vi: ['Báo giá', 'Số đơn', 'Khách hàng', 'Hạn báo giá'], en: ['Quotations', 'Expiration'] },
  orders: {
    vi: ['Đơn bán hàng', 'Số đơn', 'Trạng thái lập hoá đơn'],
    en: ['Sales Orders', 'Invoice Status'],
  },
}

for (const lang of ['vi', 'en'] as const)
  test(`list frame: title and headings are there before the answer (${lang})`, () => {
    const pages = {
      quotations: drawn(quotationsFrame, quotationsPageView, '/admin/sales/quotations?q=An', lang),
      orders: drawn(ordersFrame, ordersPageView, '/admin/sales/orders?q=An', lang),
    }
    for (const [name, { data, content }] of Object.entries(pages)) {
      for (const heading of headings[name as keyof typeof headings][lang])
        assert.ok(content.includes(heading), heading)
      assert.match(content, /<h1[^>]*data-ui="list-page-title"/)
      assert.match(content, /data-ui="ft-placeholder"/)
      assert.match(content, /value="An"/)
      // Only words a reader sees: the props an island carries are data.
      const shown = content.replace(/<[^>]*>/g, ' ')
      assert.doesNotMatch(shown, /\b(sale_backend|backend)\./)
      assert.equal(data.list.read, '')
      assert.equal(data.list.initial, undefined)
      assert.equal(data.list.selection, null)
      assert.doesNotMatch(content, /bulk-form|quotations\/new/)
    }
    assert.equal(pages.quotations.data.createHref, null)
  })

test('list frame: a page shown before gives its columns only, never its rows or actions', () => {
  const first = drawn(quotationsFrame, quotationsPageView, '/admin/sales/quotations', 'vi').data
  const print = {
    key: 'print',
    label: 'In',
    format: { kind: 'link', field: 'print', hrefField: 'printHref' },
  }
  const last = {
    ...first,
    createHref: '/admin/sales/quotations/new',
    list: {
      ...first.list,
      columns: [...first.list.columns, print],
      initial: { total: 3 },
      selection: { formId: 'x' },
    },
  } as unknown as typeof first
  const { data } = drawn(quotationsFrame, quotationsPageView, '/admin/sales/quotations', 'vi', last)
  assert.equal(data.list.columns.at(-1)?.key, 'print')
  assert.equal(data.list.initial, undefined)
  assert.equal(data.list.selection, null)
  assert.equal(data.createHref, null)
})

test('list frame: orders of one variant keep the place of the notice', () => {
  const { content } = drawn(ordersFrame, ordersPageView, '/admin/sales/orders?productId=p1', 'vi')
  assert.match(content, /Đơn có …/)
})
