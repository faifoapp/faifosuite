import type { Message } from '@faifoapp/ketjs'

// Messages of the delivery concern; the module's messages.ts spreads them into the catalogue.
export const deliveryMessages: Record<'vi' | 'en', Record<string, Message>> = {
  vi: {
    'error.delivery.invalid': 'Ngày cam kết hoặc chính sách giao không hợp lệ.',
    'error.delivery.windowInvalid': 'Giờ giao phải là một giờ, hoặc từ giờ này đến giờ sau đó trong ngày.',
    'error.delivery.windowNeedsDate': 'Chọn ngày giao trước khi nhập giờ giao.',
    'error.delivery.cardTooLong': 'Lời thiệp dài tối đa 1.000 ký tự.',
    'error.delivery.ribbonTooLong': 'Chữ ruy băng dài tối đa 200 ký tự.',
    'error.delivery.beforeOrder': 'Ngày cam kết không được trước ngày lập đơn.',
    'error.delivery.missing': 'Không tìm thấy đơn bán.',
    'error.delivery.locked': 'Không thể sửa kế hoạch giao của đơn đã khóa hoặc đã hủy.',
    'error.delivery.conflict': 'Đơn hoặc phiếu kho đã thay đổi. Hãy tải lại.',
  },
  en: {
    'error.delivery.invalid': 'The commitment date or delivery policy is invalid.',
    'error.delivery.windowInvalid':
      'Delivery hours must be one time, or a start and a later end on the same day.',
    'error.delivery.windowNeedsDate': 'Choose the delivery date before its hours.',
    'error.delivery.cardTooLong': 'The card message is limited to 1,000 characters.',
    'error.delivery.ribbonTooLong': 'The ribbon text is limited to 200 characters.',
    'error.delivery.beforeOrder': 'The commitment date cannot precede the order date.',
    'error.delivery.missing': 'The sales order was not found.',
    'error.delivery.locked': 'A locked or cancelled order cannot change its delivery plan.',
    'error.delivery.conflict': 'The order or transfer changed. Reload before retrying.',
  },
}
