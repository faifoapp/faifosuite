import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { stockRouteCreateModal } from '../packages/faifosuite/src/modules/stock_backend/screens/stock-routes/create.tsx'

const messages: Record<string, string> = {
  'stock_backend.action.cancel': 'Hủy',
  'stock_backend.action.create': 'Tạo mới',
  'stock_backend.field.sequence': 'Thứ tự',
  'stock_backend.stockRoute.create.hint': 'Tạo tuyến trước, sau đó cấu hình các quy tắc.',
  'stock_backend.stockRoute.create.title': 'Tạo tuyến cung ứng',
  'stock_backend.stockRoute.detail.information.hint': 'Tên và thứ tự ưu tiên của tuyến.',
  'stock_backend.stockRoute.detail.information.title': 'Thông tin tuyến',
  'stock_backend.stockRoute.field.name': 'Tên tuyến',
  'stock_backend.stockRoute.field.name.placeholder': 'Ví dụ: Nhận hàng hai bước',
  'stock_backend.stockRoute.field.sequence.help': 'Số nhỏ hơn được ưu tiên.',
}

const translate = ((key: string) => messages[key] ?? key) as Translator
translate.locale = 'vi'
translate.has = (key) => key in messages
translate.resolves = translate.has

test('stock route create: renders the preserved route fields in the modal', () => {
  const html = renderToString(
    stockRouteCreateModal(translate, {
      action: '/admin/stock/routes/new?lang=vi',
      cancelHref: '/admin/stock/routes?lang=vi',
      errors: ['Dữ liệu chưa hợp lệ'],
    }),
  )

  // The native form opens over its list, with one title, one way back and one primary action.
  assert.equal(html.match(/role="dialog"/g)?.length, 1)
  assert.equal(html.match(/data-variant="primary"/g)?.length, 1)
  assert.match(html, /id="stock-route-create-form"/)
  assert.match(html, /data-scope="stock-route-create"/)
  assert.match(html, /action="\/admin\/stock\/routes\/new\?lang=vi"/)
  assert.match(html, /data-ui="form-errors"[^>]*role="alert"[\s\S]*?Dữ liệu chưa hợp lệ/)
  assert.match(html, /name="name"[\s\S]*?name="sequence"/)
  assert.match(html, /name="name"[^>]*placeholder="Ví dụ: Nhận hàng hai bước"/)
  assert.match(html, /name="sequence"[^>]*value="10"/)
  assert.match(html, /Số nhỏ hơn được ưu tiên/)
})
