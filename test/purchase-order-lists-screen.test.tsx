import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { purchaseListHtml } from './purchase-list-page.ts'

const messages: Record<string, string> = {
  'backend.chrome.next': 'Trang sau',
  'backend.chrome.previous': 'Trang trước',
  'purchase_backend.action.cancel': 'Huỷ',
  'purchase_backend.action.createRfq': 'Tạo yêu cầu báo giá',
  'purchase_backend.dashboard.records': 'Bản ghi',
  'purchase_backend.dashboard.toApprove': 'Chờ duyệt',
  'purchase_backend.dashboard.toBill': 'Chờ lập hoá đơn',
  'purchase_backend.dashboard.toSend': 'Cần gửi',
  'purchase_backend.dashboard.waiting': 'Đang chờ',
  'purchase_backend.empty': 'Chưa có dữ liệu.',
  'purchase_backend.emptyHint': 'Tạo bản ghi đầu tiên để bắt đầu.',
  'purchase_backend.feedback.rejected': 'Chưa lưu được',
  'purchase_backend.feedback.rejectedField': 'Trường "{field}" chưa hợp lệ.',
  'purchase_backend.field.amountTotal': 'Tổng tiền',
  'purchase_backend.field.dateOrder': 'Ngày đặt hàng',
  'purchase_backend.field.invoiceStatus': 'Trạng thái lập hoá đơn',
  'purchase_backend.field.name': 'Số đơn',
  'purchase_backend.field.partnerRef': 'Tham chiếu nhà cung cấp',
  'purchase_backend.field.pickingType': 'Nhập vào',
  'purchase_backend.field.state': 'Trạng thái',
  'purchase_backend.field.vendor': 'Nhà cung cấp',
  'purchase_backend.invoiceStatus.no': 'Chưa cần lập hoá đơn',
  'purchase_backend.invoiceStatus.to invoice': 'Chờ lập hoá đơn',
  'purchase_backend.orders.empty': 'Chưa có đơn mua nào.',
  'purchase_backend.orders.emptyHint': 'Đơn mua sinh ra khi RFQ được xác nhận.',
  'purchase_backend.orders.openRequests': 'Mở yêu cầu báo giá',
  'purchase_backend.orders.title': 'Đơn mua hàng',
  'purchase_backend.rfqs.title': 'Yêu cầu báo giá',
  'purchase_backend.setup.hint': 'Chưa có: {missing}.',
  'purchase_backend.setup.openInventory': 'Mở cấu hình kho',
  'purchase_backend.setup.openPartners': 'Mở danh bạ đối tác',
  'purchase_backend.setup.pickingTypes': 'loại phiếu nhập kho',
  'purchase_backend.setup.title': 'Cần cấu hình trước',
  'purchase_backend.setup.vendors': 'nhà cung cấp',
  'purchase_backend.state.draft': 'RFQ',
  'purchase_backend.state.purchase': 'Đơn mua hàng',
  'purchase_backend.state.sent': 'RFQ đã gửi',
  'purchase_backend.state.to approve': 'Chờ duyệt',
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

const order = {
  id: 'rfq-1',
  name: 'RFQ00001',
  partnerId: 'vendor-1',
  partnerName: 'NCC An Phú',
  dateOrder: '2026-08-20',
  state: 'draft',
  invoiceStatus: 'no',
  amountTotal: '1500000',
  currency: 'VND',
}

test('purchase requests: one title, the create action, scoped rows and formatted values', () => {
  const html = purchaseListHtml(translate, 'rfqs', [order], {
    createHref: '/admin/purchase/rfqs/new?lang=vi&returnTo=%2Fadmin%2Fpurchase%2Frfqs%3Flang%3Dvi',
  })
  assert.match(html, /data-ui="list-page"/)
  assert.equal((html.match(/<h1/g) ?? []).length, 1)
  assert.match(html, /href="\/admin\/purchase\/rfqs\/new\?lang=vi&amp;returnTo=/)
  // A row is a link from the server on: its page answers before the client pages have loaded.
  assert.match(html, /href="\/admin\/purchase\/rfqs\/rfq-1\?lang=vi&amp;returnTo=/)
  assert.match(html, /NCC An Phú/)
  assert.match(html, /data-tone="neutral"[\s\S]*?RFQ/)
  assert.match(html, /1\.500\.000/)
  // The order day reads as a Vietnamese short date, not the stored ISO day.
  assert.match(html, />20\/8\/26</)
  assert.match(html, /id="purchase-rfqs-help"/)
})

test('purchase orders: no create action, its own rows and its own guide', () => {
  const html = purchaseListHtml(translate, 'orders', [
    { ...order, id: 'po-1', name: 'PO00001', state: 'purchase', invoiceStatus: 'to invoice' },
  ])
  assert.match(html, /PO00001/)
  assert.match(html, /Chờ lập hoá đơn/)
  assert.doesNotMatch(html, /\/rfqs\/new/)
  assert.match(html, /id="purchase-orders-help"/)
  assert.match(purchaseListHtml(translate, 'orders', []), /Chưa có đơn mua nào/)
})
