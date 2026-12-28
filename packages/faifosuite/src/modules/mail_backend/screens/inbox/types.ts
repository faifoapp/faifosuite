import type { RowListProps } from '../../../../ui/client/row-list-island.tsx'

export type InboxPageData = {
  list: RowListProps
  /** What the "mark all" button says; null when this viewer may not. */
  markAll: { label: string; failed: string } | null
}

export type NotificationModalData = {
  lang: 'vi' | 'en'
  record: {
    id: string
    title: string
    body: string
    kind: string
    target: string
    /** Null when the record has no page this viewer can open. */
    href: string | null
    at: string
    read: boolean
  }
  permissions: { read: boolean }
}
