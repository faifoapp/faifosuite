// The new-document forms from data alone, so the server and the client draw the same page.

import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import type { Frame } from '../../../../ui/page-kit.ts'
import { fieldFromData, type FieldData } from '../../../../ui/markup-data.ts'
import { isPending, type PendingDocument, pendingDocumentView } from '../document-pending/view.tsx'
import { customerInvoiceFormScreen } from '../customer-invoice-form.tsx'
import { type GuideData, withGuide } from '../guide-data.ts'
import { paymentFormScreen } from '../payment-form.tsx'
import { vendorBillFormScreen } from '../vendor-bill-form.tsx'

export type DocumentFormData = {
  action: string
  cancelHref: string
  /** The id the document will have, so sending the form twice records it once. */
  id: string
  fields: FieldData[]
  errors?: string[]
  help: GuideData | null
}

const formOptions = (frame: Frame, { help, id: _id, fields, ...data }: DocumentFormData) => ({
  ...data,
  frame: withGuide(frame, help),
  fields: fields.map(fieldFromData),
})

export const customerInvoiceFormView = (
  _: Translator,
  frame: Frame,
  data: DocumentFormData | PendingDocument,
): TemplateResult =>
  isPending(data)
    ? pendingDocumentView(_, frame, data)
    : customerInvoiceFormScreen(_, { ...formOptions(frame, data), idempotencyKey: data.id })

export const vendorBillFormView = (
  _: Translator,
  frame: Frame,
  data: DocumentFormData | PendingDocument,
): TemplateResult =>
  isPending(data)
    ? pendingDocumentView(_, frame, data)
    : vendorBillFormScreen(_, { ...formOptions(frame, data), idempotencyKey: data.id })

export const paymentFormView = (
  _: Translator,
  frame: Frame,
  data: DocumentFormData | PendingDocument,
): TemplateResult =>
  isPending(data)
    ? pendingDocumentView(_, frame, data)
    : paymentFormScreen(_, { ...formOptions(frame, data), paymentId: data.id })
