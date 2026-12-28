export type DeliveryModalData = {
  lang: 'vi' | 'en'
  record: {
    id: string
    title: string
    recipients: string
    target: string
    state: string
    attempts: string
    queuedAt: string
    sentAt: string
    providerId: string
    failed: boolean
  }
  permissions: { retry: boolean; cancel: boolean }
}
