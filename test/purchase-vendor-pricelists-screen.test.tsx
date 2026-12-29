import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { renderToString, type TemplateResult } from '@faifoapp/ketjs-view'
import { vendorPricesHtml } from './purchase-list-page.ts'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { vendorPricelistDefinition } from '../packages/faifosuite/src/modules/purchase_backend/screens/vendor-price/page.tsx'

const messages: Record<string, string> = {
  'backend.chrome.next': 'Trang sau',
  'backend.chrome.previous': 'Trang trước',
  'purchase_backend.action.addVendorPrice': 'Thêm giá nhà cung cấp',
  'purchase_backend.action.cancel': 'Huỷ',
  'purchase_backend.action.saveMethod': 'Lưu chính sách',
  'purchase_backend.dashboard.records': 'Bản ghi',
  'purchase_backend.empty': 'Chưa có dữ liệu.',
  'purchase_backend.emptyHint': 'Tạo bản ghi đầu tiên để bắt đầu.',
  'purchase_backend.feedback.rejected': 'Chưa lưu được',
  'purchase_backend.feedback.rejectedField': 'Trường "{field}" không hợp lệ.',
  'purchase_backend.feedback.rejectedHint': 'Kiểm tra các trường bắt buộc.',
  'purchase_backend.field.dateEnd': 'Ngày kết thúc',
  'purchase_backend.field.dateStart': 'Ngày bắt đầu',
  'purchase_backend.field.delay': 'Thời gian giao hàng',
  'purchase_backend.field.discount': 'Chiết khấu',
  'purchase_backend.field.minQty': 'Số lượng tối thiểu',
  'purchase_backend.field.priceUnit': 'Đơn giá',
  'purchase_backend.field.product': 'Sản phẩm',
  'purchase_backend.field.productCode': 'Mã sản phẩm NCC',
  'purchase_backend.field.productName': 'Tên sản phẩm NCC',
  'purchase_backend.field.purchaseMethod': 'Chính sách kiểm soát',
  'purchase_backend.field.sequence': 'Ưu tiên',
  'purchase_backend.field.template': 'Mẫu sản phẩm',
  'purchase_backend.field.uom': 'Đơn vị',
  'purchase_backend.field.variant': 'Biến thể',
  'purchase_backend.field.vendor': 'Nhà cung cấp',
  'purchase_backend.method.title': 'Chính sách lập hoá đơn sản phẩm',
  'purchase_backend.pricelists.title': 'Bảng giá nhà cung cấp',
  'purchase_backend.field.validity': 'Hiệu lực',
  'purchase_backend.validity.current': 'Đang hiệu lực',
  'purchase_backend.validity.upcoming': 'Sắp hiệu lực',
  'purchase_backend.validity.expired': 'Hết hạn',
  'purchase_backend.validity.always': 'Không giới hạn',
  'purchase_backend.validity.from': 'Từ',
  'purchase_backend.validity.until': 'Đến',
}

const translate = ((key: string, params?: Record<string, unknown>) => {
  let value = messages[key] ?? key
  for (const [name, replacement] of Object.entries(params ?? {}))
    value = value.replaceAll(`{${name}}`, String(replacement))
  return value
}) as Translator
translate.locale = 'vi'
translate.has = (key) => key in messages
translate.resolves = translate.has

const price = {
  id: 'price-1',
  vendor: 'NCC An Phú',
  product: 'Bàn làm việc',
  min: '5',
  price: '1.500.000 ₫',
  discount: '3%',
  delay: '2',
  validity: 'Đang hiệu lực · Không giới hạn',
}

test('vendor prices: actions in the header, numbers to the right, and the billing policy apart from the list', () => {
  const html = vendorPricesHtml(translate, [price], {
    headerLinks: [
      { label: 'Chính sách', variant: 'secondary', over: { policy: '1' } },
      { label: 'Thêm giá', variant: 'primary', page: '/admin/purchase/vendor-pricelists/new' },
    ],
  })
  const start = html.indexOf('data-ui="list-page-header"')
  const header = html.slice(start, html.indexOf('</header>', start))
  assert.match(header, /href="\/admin\/purchase\/vendor-pricelists\/new\?returnTo=/)
  assert.match(header, /href="\/admin\/purchase\/vendor-pricelists\?policy=1"/)
  assert.doesNotMatch(html, /name="purchaseMethod"/)
  for (const text of Object.values(price).slice(1)) assert.ok(html.includes(text), text)
  assert.match(html, /id="purchase-vendor-pricelist-help"[\s\S]*?Yêu cầu báo giá chọn giá thế nào/)
})

test('vendor prices: a reader without write grants gets the rows and no action', () => {
  const html = vendorPricesHtml(translate, [price])
  assert.match(html, /NCC An Phú/)
  assert.doesNotMatch(html, /vendor-pricelists\/new|policy=1|name="purchaseMethod"/)
})

test('vendor prices: the billing policy opens over the list and shows a refused save', () => {
  const html = vendorPricesHtml(translate, [price], {
    invalid: 'templateId',
    policy: {
      action: '/admin/purchase/vendor-pricelists?policy=1',
      closeHref: '/admin/purchase/vendor-pricelists',
      templates: [{ value: 'desk', label: 'Bàn làm việc' }],
      control: '<input name="templateId">',
    },
  })
  assert.match(html, /role="dialog"[\s\S]*?action="\/admin\/purchase\/vendor-pricelists\?policy=1"/)
  assert.match(html, /name="action" value="method"/)
  assert.match(html, /name="templateId"[\s\S]*?name="purchaseMethod"/)
  assert.match(html, /Kiểm tra các trường bắt buộc/)
  assert.match(html, /NCC An Phú/)
})

test('the shared supplier-price form keeps fields, defaults and draft errors', () => {
  const context: Parameters<NonNullable<typeof vendorPricelistDefinition.body>>[0] = {
    id: 'new',
    kind: 'purchase.vendorPrice',
    creating: true,
    tab: '',
    data: {
      record: {},
      save: true,
      draftId: 'draft-price',
      choices: {},
      lang: 'en',
      companyLabel: 'Kết Việt Hà Nội',
      currency: 'VND',
    },
    t: (key) => key,
    outcome: () => null,
    fieldError: (field) => (field === 'price' ? 'Price is invalid' : null),
    draft: (_field, fallback = '') => fallback,
    draftChecked: (_name, _value, fallback = false) => fallback,
    busy: false,
    dialog: null,
    href: () => '',
    state: (_key, fallback = '') => fallback,
  }
  const html = renderToString(vendorPricelistDefinition.body!(context) as TemplateResult)
  for (const field of ['partnerId', 'productTemplateId', 'productId'])
    assert.match(html, new RegExp(`&quot;name&quot;:&quot;${field}&quot;`))
  for (const field of [
    'productUomId',
    'minQty',
    'price',
    'discount',
    'delay',
    'sequence',
    'productCode',
    'productName',
    'dateStart',
    'dateEnd',
  ])
    assert.match(html, new RegExp(`name="${field}"`))
  assert.match(html, /name="minQty"[^>]*value="0"/)
  assert.match(html, /name="delay"[^>]*value="1"/)
  assert.match(html, /Price is invalid/)
})

async function bootVendorPricelist(t: TestContext) {
  const e2e = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => e2e.close())
  const scope = { company: 'acme', branches: null }
  const fixture = (name: string, input: Record<string, unknown>) => e2e.fixture.call(name, input, { scope })
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('partner.savePartner', { id: 'vendor', kind: 'company', name: 'NCC An Phú' })
  await fixture('company.saveCompany', {
    id: 'acme',
    partnerId: 'acme-party',
    code: 'KVHN',
    currency: 'VND',
  })
  await fixture('user.createUser', {
    id: 'admin',
    login: 'admin',
    password: 'correct horse',
    name: 'Administrator',
    defaultCompanyId: 'acme',
    superuser: true,
  })
  await fixture('user.grantCompany', { id: 'admin:acme', userId: 'admin', companyId: 'acme' })
  await e2e.client.login({ login: 'admin', password: 'correct horse' })
  const call = (name: string, input: Record<string, unknown> = {}) => e2e.client.call(name, input)
  await call('uom.saveUnit', { id: 'unit', name: 'Đơn vị', relativeFactor: '1' })
  await call('product.saveTemplate', {
    id: 'desk',
    name: 'Bàn làm việc',
    type: 'goods',
    uomId: 'unit',
    listPrice: '2000000',
    purchaseOk: true,
  })
  await call('product.saveVariant', {
    id: 'desk-default',
    templateId: 'desk',
    defaultCode: 'BAN-01',
    combinationKey: '',
  })
  await call('stock.savePickingType', { id: 'incoming', name: 'Nhập hàng', code: 'incoming' })
  return { e2e, call }
}

test('purchase vendor pricelist routes: /new keeps locale, POST redirect and legacy endpoint compatibility', async (t) => {
  const { e2e, call } = await bootVendorPricelist(t)
  const list = await e2e.client.get('/admin/purchase/vendor-pricelists?lang=vi', {
    headers: { accept: 'text/html' },
  })
  assert.equal(list.status, 200)
  const listHtml = await list.text()
  // The list links to the canonical create page with a return URL.
  assert.match(listHtml, /href="\/admin\/purchase\/vendor-pricelists\/new\?lang=vi&amp;returnTo=/)
  assert.doesNotMatch(listHtml, /purchase-vendor-pricelist-create/)

  const create = await e2e.client.get('/admin/purchase/vendor-pricelists/new?lang=vi', {
    headers: { accept: 'text/html' },
  })
  assert.equal(create.status, 200)
  const createHtml = await create.text()
  assert.match(createHtml, /purchase\.vendor-price-page/)
  assert.match(createHtml, /KVHN/)
  assert.match(createHtml, /VND/)

  const saved = await e2e.client.post(
    '/admin/purchase/vendor-pricelists/new?lang=vi',
    new URLSearchParams({
      partnerId: 'vendor',
      productTemplateId: 'desk',
      productId: 'desk-default',
      productUomId: 'unit',
      minQty: '5',
      price: '1500000',
      discount: '3',
      delay: '2',
      sequence: '1',
    }),
    { headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' } },
  )
  assert.equal(saved.status, 200)
  assert.match(saved.url, /\/admin\/purchase\/vendor-pricelists\?lang=vi$/)
  assert.equal(((await call('purchase.listSupplierInfo')) as { value: unknown[] }).value.length, 1)

  const [price] = ((await call('purchase.listSupplierInfo')) as { value: { id: string }[] }).value
  const direct = await e2e.client.get(`/admin/purchase/vendor-pricelists/${price!.id}?lang=en`, {
    headers: { accept: 'text/html' },
  })
  assert.equal(direct.status, 200)
  assert.match(await direct.text(), /purchase\.vendor-price-page/)
  const oldLink = await e2e.client.get(
    `/admin/purchase/vendor-pricelists?lang=vi&q=ncc&record=purchase.vendorPrice:${price!.id}`,
    { headers: { accept: 'text/html' } },
  )
  const redirected = new URL(oldLink.url)
  assert.equal(redirected.pathname, `/admin/purchase/vendor-pricelists/${price!.id}`)
  assert.match(redirected.searchParams.get('returnTo') ?? '', /[?&]q=ncc/)
  const missing = await e2e.client.get('/admin/purchase/vendor-pricelists/missing?lang=vi', {
    headers: { accept: 'text/html' },
  })
  assert.equal(missing.status, 404)

  const legacy = await e2e.client.post(
    '/admin/purchase/vendor-pricelists?lang=vi',
    new URLSearchParams({
      partnerId: 'vendor',
      productTemplateId: 'desk',
      productUomId: 'unit',
      price: '1400000',
    }),
    { headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' } },
  )
  assert.equal(legacy.status, 200)
  assert.match(legacy.url, /\/admin\/purchase\/vendor-pricelists\?lang=vi$/)
  assert.equal(((await call('purchase.listSupplierInfo')) as { value: unknown[] }).value.length, 2)

  const invalid = await e2e.client.post(
    '/admin/purchase/vendor-pricelists/new?lang=vi',
    new URLSearchParams({}),
    { headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' } },
  )
  assert.equal(invalid.status, 200)
  assert.match(invalid.url, /\/admin\/purchase\/vendor-pricelists\/new\?lang=vi&invalid=partnerId$/)
  assert.match(
    await invalid.text(),
    /data-ui="notice"(?: class="[^"]*")? data-tone="danger"[\s\S]*?Chưa lưu được/,
  )
  // With a vendor chosen, the missing product is reported on the field this form posts (P48 names it templateId).
  const noProduct = await e2e.client.post(
    '/admin/purchase/vendor-pricelists/new?lang=vi',
    new URLSearchParams({ partnerId: 'vendor' }),
    { headers: { accept: 'text/html', 'content-type': 'application/x-www-form-urlencoded' } },
  )
  assert.match(noProduct.url, /\/admin\/purchase\/vendor-pricelists\/new\?lang=vi&invalid=productTemplateId$/)

  const refused = await e2e.client.post(
    '/admin/purchase/vendor-pricelists/new?lang=vi',
    new URLSearchParams({}),
    {
      headers: {
        accept: 'text/html',
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'https://outside.example',
      },
    },
  )
  assert.equal(refused.status, 403)
})
