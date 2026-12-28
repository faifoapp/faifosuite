import type { Row } from '@faifoapp/ketjs'

export type PaymentMethodRow = Row & {
  id: string
  configured: boolean
  journalName?: string | null
  accountName?: string | null
}

export type PaymentMethodModalData = {
  lang: 'vi' | 'en'
  record: { method: string; journalId: string; accountName: string; revisionId: string }
  permissions: { edit: boolean }
  /** The journals screen for a viewer who may change a journal, else empty. */
  journalsHref: string
  choices: { journals: Array<{ id: string; label: string; accountName: string }> }
}
