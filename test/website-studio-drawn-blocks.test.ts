import assert from 'node:assert/strict'
import { test } from 'node:test'
import { callFn, compose, createTheme, migrateOne, sqliteAdapter } from '@faifoapp/ketjs'
import { paperTheme, renderStudioPublic, websiteRetail } from 'faifosuite'
import { createCommerceDeployment } from 'faifosuite/deployment'
import { renderToString } from '@faifoapp/ketjs-view'
import { blockPicker } from '../packages/website-client/client/screens/builder-library.tsx'

const heading = { id: 'words', type: 'website.rich_text', settings: { heading: 'Chào bạn', body: 'Mời xem' } }
const products = { id: 'products', type: 'website_retail.products', settings: {} }
const cart = { id: 'cart', type: 'website_retail.cart', settings: {} }

const draw = (sections: unknown[], theme = 'theme_cosmetics') =>
  renderStudioPublic({
    site: { id: 'site-a', title: 'site-a', theme },
    locale: 'vi',
    menu: [],
    page: { id: 'shop', path: '/cua-hang', title: 'Cửa hàng', type: 'website.page' },
    fields: {},
    appearance: { preset: 'cosmetics' },
    meta: {},
    sections,
  })
const body = (sections: unknown[]) => String(draw(sections)?.body ?? '').replace(/<!--.*?-->/g, '')

test('a page leaves out the blocks it cannot draw and keeps the others', () => {
  const alone = body([products, cart])
  assert.match(alone, /<main/, 'a page holding only such blocks still opens')
  assert.doesNotMatch(alone, /website_retail/)

  assert.match(body([products, heading, cart]), /Mời xem/)
  const columns = { id: 'columns', type: 'website.columns', settings: {}, slots: { first: [cart, heading] } }
  assert.match(body([columns]), /<main/, 'inside columns too')
})

test('a site whose theme has templates for the retail blocks keeps its own drawing', () => {
  assert.equal(draw([products], 'theme_retail'), null)
  assert.notEqual(draw([{ ...products, type: 'other.block' }], 'theme_retail'), null)
  assert.notEqual(draw([heading], 'theme_retail'), null)
})

test('a page from before Studio leaves the two retail blocks out as well', async (t) => {
  const { modules } = createCommerceDeployment()
  const composed = [...modules, websiteRetail, paperTheme]
  const manifest = compose(composed, { companies: true })
  const db = sqliteAdapter()
  await db.open()
  t.after(() => db.close())
  await migrateOne(db, manifest)
  const call = async (name: string, input: Record<string, unknown>) =>
    (await callFn(name, input, { adapter: db, manifest, scope: { company: 'acme', branches: null } })).value
  const theme = createTheme(manifest, composed, { theme: paperTheme.name, translate: (key) => key })

  for (const [id, layout] of Object.entries({
    products: [products, heading],
    cart: [cart, heading],
    alone: [products, cart],
    columns: [{ id: 'c', type: 'website.columns', settings: {}, slots: { left: [cart], right: [heading] } }],
  })) {
    const path = `/${id}`
    const saved = await call('website.savePage', { id, path, title: 'Cửa hàng', layout })
    assert.equal((saved as { ok: boolean }).ok, true, JSON.stringify(saved))
    await call('website.publishPage', { id, published: true })
    const page = (await call('website.getEntryByPath', { siteId: '__legacy__', path })) as Record<
      string,
      unknown
    >
    const sections = typeof page.layout === 'string' ? JSON.parse(page.layout) : page.layout
    const scope = { site: { theme: paperTheme.name }, page, sections, appearance: page.appearance ?? null }
    assert.equal(renderStudioPublic(scope), null, 'the theme draws a page without an appearance')
    const markup = theme.renderRegion('website.page', scope)
    assert.match(markup, /<article/)
    assert.doesNotMatch(markup, /website_retail/)
    if (id !== 'alone') assert.match(markup, /Mời xem/, id)
  }
})

test('Studio offers only the blocks a public page draws', () => {
  const section = (title: string) => ({ title, settings: {}, slots: {} })
  const markup = renderToString(
    blockPicker({
      sections: {
        'website.rich_text': section('Văn bản'),
        'website_retail.products': section('Sản phẩm bán lẻ'),
        'website_retail.cart': section('Giỏ hàng'),
      },
      search: '',
      layout: [],
      tr: (key: string) => key,
    } as never) as never,
  )
  assert.match(markup, /Văn bản/)
  assert.doesNotMatch(markup, /Sản phẩm bán lẻ|Giỏ hàng/)
})
