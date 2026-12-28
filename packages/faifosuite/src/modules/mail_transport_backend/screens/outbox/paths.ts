export const OUTBOX_PATH = '/admin/outbox'
export const OUTBOX_READ_PATH = '/admin/outbox/read'
export const DELIVERY_KIND = 'mail.delivery'
export const OUTBOX_MARKER = 'mail-outbox'
export const deliveryContextPath = (id: string): string => `${OUTBOX_PATH}/${id}/context`
