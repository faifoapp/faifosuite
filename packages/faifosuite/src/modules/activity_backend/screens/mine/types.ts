export type ActivityModalData = {
  lang: 'vi' | 'en'
  record: {
    id: string
    summary: string
    type: string
    note: string
    feedback: string
    target: string
    /** Null when the record has no page of its own. */
    href: string | null
    dueDate: string
    due: string
    state: string
  }
  permissions: { complete: boolean; reschedule: boolean; cancel: boolean }
}
