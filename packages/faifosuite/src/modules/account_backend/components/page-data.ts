// An accounting page as plain data: its route reads and words everything, so the document and the
// client view draw the same page (`page-view.tsx`). A screen with its own interaction has its own view.
import type { FaifoGridIslandConfig, RelationSelectConfig, Tone } from 'faifo-design'
import type { ActionVariant } from '../../../ui/actions.tsx'
import type { FormField } from '../../../ui/form.tsx'

export type PageField = Omit<FormField, 'control' | 'fields' | 'standaloneControl'> & {
  /** The field is a searchable choice of records; the config names it and holds its value. */
  relation?: RelationSelectConfig
  /** A control another module's joint drew on the server, such as an editable grid. */
  markup?: string
  /** The field is a table of lines typed in place; it posts its changes under the field's name. */
  grid?: Omit<FaifoGridIslandConfig, 'name'>
  /** The field is a file to upload; the form is `multipart`. */
  file?: { accept?: string }
}

export type PageForm = {
  id: string
  action: string
  /** `get` asks the page for something else; `post` writes, and the page stays while it does. */
  method: 'get' | 'post'
  submit: string
  submitVariant?: ActionVariant
  fields: PageField[]
  hidden?: Record<string, string | string[]>
  errors?: string[]
  multipart?: boolean
  /** Warn before the page is left with something typed; `draft` when the form already holds unsaved input. */
  guard?: boolean | 'draft'
  /** The answer is a file: the browser posts the form itself instead of the page. */
  native?: boolean
  /** The form shows what it takes, but cannot be sent yet. */
  disabled?: boolean
}

export type PageAction = {
  label: string
  href: string
  variant?: ActionVariant
  /** The address answers a file rather than a page. */
  file?: boolean
}

/** A one-button write, beside a row or in a page's header. */
export type PageCommand = {
  id?: string
  label: string
  action: string
  hidden: Record<string, string>
  variant?: ActionVariant
  disabled?: boolean
  /** The answer is a file: the browser posts the button itself instead of the page. */
  native?: boolean
  /** Send this form as it stands, with the button's `action`, instead of `hidden` alone. */
  form?: string
}

/** What a link among rows says beyond its text: which one is open, and what it opens beside the page. */
export type PageLinkState = {
  current: boolean
  /** The id of the place the link opens into. */
  controls?: string
  /** `data-<marker>`, for the runtime that moves between these links. */
  marker?: string
}

export type PageCell =
  | string
  | { text: string; href?: string; tone?: Tone; link?: PageLinkState }
  | { actions?: PageAction[]; commands?: PageCommand[] }
  | { links: Array<{ text: string; href?: string }> }

export type PageColumn = {
  key: string
  label: string
  kind?: 'identifier' | 'currency' | 'number' | 'date' | 'status' | 'actions'
  priority?: 'primary'
  wide?: boolean
}

export type PageFact = { id: string; label: string; value: string; detail?: string; href?: string }

export type PageBlock =
  | {
      kind: 'notice'
      tone: 'info' | 'warning' | 'danger' | 'positive'
      title: string
      message: string
      links?: Array<{ text: string; href: string }>
    }
  | { kind: 'text'; text: string }
  /** The numbers the page is about. */
  | { kind: 'totals'; items: PageFact[] }
  | { kind: 'details'; title: string; description?: string; items: PageFact[] }
  | { kind: 'form'; title: string; description?: string; actions?: PageAction[]; form: PageForm }
  /** What another module's joint drew on the server for this page, such as a payment code. */
  | { kind: 'markup'; title: string; description?: string; lines?: string[]; markup: string }
  | { kind: 'commands'; title: string; description?: string; commands: PageCommand[] }
  | {
      kind: 'table'
      id: string
      title: string
      description?: string
      actions?: PageAction[]
      columns: PageColumn[]
      /** `href` opens the row; `cells` are keyed by column. */
      rows: Array<{ id: string; href?: string; cells: Record<string, PageCell> }>
      empty: { title: string; message?: string }
    }

/** A dialog over the page; the address says it is open, so a refresh keeps it and `closeHref` closes it. */
export type PageDialog = {
  id: string
  title: string
  description?: string
  closeHref: string
  closeLabel: string
  size?: 'small' | 'default' | 'large'
  /** What asks before a form in the dialog is left with something typed. */
  unsaved?: string
  blocks: PageBlock[]
}

/** One question before a write that is hard to undo, open from the address like a dialog. */
export type PageConfirm = {
  id: string
  title: string
  message: string
  closeHref: string
  closeLabel: string
  submit: string
  submitVariant?: ActionVariant
  action: string
  hidden: Record<string, string>
  /** What the person fills in to confirm, such as the reason. */
  fields?: PageField[]
  errors?: string[]
}

export type PageData = {
  title: string
  description?: string
  /** The list a record or its form belongs to; the page is then a record page with the way back. */
  back?: string
  status?: { label: string; tone: Tone }
  actions?: PageAction[]
  commands?: PageCommand[]
  /** What the page is asked for: dates, an account, a book. */
  filter?: PageForm
  blocks: PageBlock[]
  dialog?: PageDialog
  confirm?: PageConfirm
  footer?: string
}
