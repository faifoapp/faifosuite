import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { workCenterFormScreen } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/index.ts'

const messages: Record<string, string> = {
  'manufacturing_backend.action.archive': 'Lưu trữ',
  'manufacturing_backend.action.cancel': 'Hủy',
  'manufacturing_backend.action.create': 'Tạo',
  'manufacturing_backend.action.restore': 'Khôi phục',
  'manufacturing_backend.action.save': 'Lưu',
  'manufacturing_backend.empty.workCenters': 'Chưa có trung tâm sản xuất',
  'manufacturing_backend.empty.workCentersHint': 'Thêm trung tâm để cấu hình công đoạn.',
  'manufacturing_backend.field.actions': 'Thao tác',
  'manufacturing_backend.field.capacity': 'Công suất',
  'manufacturing_backend.field.code': 'Mã',
  'manufacturing_backend.field.cost': 'Chi phí/giờ',
  'manufacturing_backend.field.efficiency': 'Hiệu suất (%)',
  'manufacturing_backend.field.name': 'Tên',
  'manufacturing_backend.field.state': 'Trạng thái',
  'manufacturing_backend.state.active': 'Đang hoạt động',
  'manufacturing_backend.state.archived': 'Đã lưu trữ',
  'manufacturing_backend.workCenters.create': 'Thêm trung tâm',
  'manufacturing_backend.workCenters.edit': 'Chỉnh sửa trung tâm',
  'manufacturing_backend.workCenters.title': 'Trung tâm sản xuất',
}

const translate = ((key: string) => messages[key] ?? key) as Translator
translate.locale = 'vi'
translate.has = (key) => key in messages
translate.resolves = translate.has

const row = {
  id: 'packing',
  code: 'PACK',
  name: 'Đóng gói',
  capacity: '3',
  timeEfficiency: '88',
  costPerHour: '125000',
  active: true,
  editHref: '/admin/manufacturing/work-centers?edit=packing&lang=vi',
}

test('manufacturing work center edit: the page retains capacity, efficiency, cost and errors', () => {
  const html = renderToString(
    workCenterFormScreen(translate, {
      action: '/admin/manufacturing/work-centers?edit=packing&lang=vi',
      cancelHref: '/admin/manufacturing/work-centers?lang=vi',
      editing: true,
      errors: ['capacity: Giá trị không hợp lệ.'],
      values: { ...row, capacity: '-2' },
    }),
  )

  assert.match(html, /Chỉnh sửa trung tâm/)
  assert.match(html, /action="\/admin\/manufacturing\/work-centers\?edit=packing&amp;lang=vi"/)
  assert.match(html, /href="\/admin\/manufacturing\/work-centers\?lang=vi"/)
  assert.match(html, /name="id" value="packing"/)
  assert.equal(html.match(/data-ui="form-field"/g)?.length, 6)
  assert.match(html, /name="code"[^>]*value="PACK"/)
  assert.match(html, /name="capacity"[^>]*value="-2"/)
  assert.match(html, /name="timeEfficiency"[^>]*value="88"/)
  // The server writes a plain decimal: a submit before the client runtime must not read 125.000 as 125.
  assert.match(html, /name="costPerHour"[^>]*data-number-locale="inherit"[^>]*value="125000"/)
  assert.match(html, /capacity: Giá trị không hợp lệ\./)
})
