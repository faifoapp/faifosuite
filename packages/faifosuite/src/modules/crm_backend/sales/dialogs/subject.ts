import type { JSXChild } from '@faifoapp/ketjs-view'
import type { FieldSpec, FormOptions, Kit } from '../shared/kit.tsx'
import type { CaseDetail } from '../shared/types.ts'

/** What a record's dialog is about: the record, and the way back to the page under it. */
export type Subject = {
  k: Kit
  detail: CaseDetail
  closeHref: string
  /** The page is mounted: islands of other modules may start in it. */
  live: boolean
  /** A sheet named by its command, over the record's own line. */
  open: (options: {
    title: string
    form: Omit<FormOptions, 'label' | 'fields' | 'row' | 'cancelHref'>
    /** The submit button, when it says more than the title. */
    label?: string
    fields: (FieldSpec | null)[]
    size?: 'small' | 'default' | 'large'
    lead?: JSXChild
  }) => JSXChild
}
