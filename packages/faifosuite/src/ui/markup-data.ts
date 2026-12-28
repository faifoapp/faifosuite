// A client page is drawn from JSON. What only the server can draw — a relation picker, a grid, another
// module's panel — travels in that JSON as its own markup and is put back in place by the view.

import { html, renderToString, trustedMarkup, type JSXChild } from '@faifoapp/ketjs-view'
import type { FormField } from './form.tsx'

/** Server content as markup; nothing when there is no content. */
export const markupOf = (content: JSXChild): string | undefined =>
  content === undefined || content === null || content === '' ? undefined : renderToString(html`${content}`)

/** The markup back as content, in the place the server would have drawn it. */
export const fromMarkup = (markup: string | undefined) =>
  markup === undefined ? undefined : html`${trustedMarkup(markup)}`

/** A form field as data. A drawn control replaces the field's options, so they are not sent twice. */
export type FieldData = Omit<FormField, 'control' | 'fields'> & { controlMarkup?: string }

export const fieldData = ({ control, fields: _nested, options, ...field }: FormField): FieldData => {
  const controlMarkup = markupOf(control)
  if (controlMarkup !== undefined) return { ...field, controlMarkup }
  return options ? { ...field, options } : field
}

export const fieldFromData = ({ controlMarkup, ...field }: FieldData): FormField =>
  controlMarkup === undefined ? field : { ...field, control: fromMarkup(controlMarkup) }
