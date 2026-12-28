import type { Row } from '@faifoapp/ketjs'
import type { FormField } from '../../../../../ui/page-kit.ts'
import type { CollectionAction } from '../forms.ts'

/** A field as data: a grid another module draws travels as its rendered markup. */
export type ActionField = Omit<FormField, 'control' | 'fields'> & { controlMarkup?: string }

export type ActionPageProps = {
  href: string
  action: CollectionAction
  fields: ActionField[]
  errors: string[]
  hidden: Record<string, string>
  current?: Row
  /** What the payment-evidence rules say, in each language. */
  guidance?: Row
  /** The payment QR the command answered, when this is the QR action. */
  qr?: Row
}
