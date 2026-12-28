export const INBOX_PATH = '/admin/inbox'
export const INBOX_READ_PATH = '/admin/inbox/read'
export const NOTIFICATION_KIND = 'mail.notification'
export const INBOX_MARKER = 'mail-inbox'
export const notificationContextPath = (id: string): string => `${INBOX_PATH}/${id}/context`
