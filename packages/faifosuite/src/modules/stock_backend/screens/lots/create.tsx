import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { modalForm } from '../../../../ui/page-kit.ts'
import type { FormField, FormOption } from '../../../../ui/page-kit.ts'

export type LotCreateModalOptions = {
  products: FormOption[]
  /** Locale-aware endpoint supplied by the route. */
  action: string
  /** Locale-aware list destination supplied by the route. */
  cancelHref: string
  errors?: readonly string[]
}

const lotFields = (_: Translator, options: LotCreateModalOptions): FormField[] => [
  {
    name: 'productId',
    label: _('stock_backend.lot.field.product'),
    type: 'select',
    options: options.products,
    required: true,
    help: _('stock_backend.lot.create.product.help'),
  },
  {
    name: 'name',
    label: _('stock_backend.field.lotSerial'),
    placeholder: _('stock_backend.lot.create.name.placeholder'),
    required: true,
  },
  { name: 'ref', label: _('stock_backend.lot.field.reference') },
  {
    name: 'note',
    label: _('stock_backend.lot.field.description'),
    type: 'textarea',
    span: 'full',
  },
]

export const lotCreateModal = (_: Translator, options: LotCreateModalOptions): TemplateResult =>
  modalForm({
    id: 'lot-create',
    title: _('stock_backend.lot.create.title'),
    closeHref: options.cancelHref,
    closeLabel: _('stock_backend.action.cancel'),
    presentation: 'dialog',
    form: {
      id: 'lot-create-form',
      scope: 'lot-create',
      action: options.action,
      submit: _('stock_backend.action.create'),
      submitVariant: 'primary',
      errors: options.errors,
      fields: lotFields(_, options),
      cancelHref: options.cancelHref,
      cancelLabel: _('stock_backend.action.cancel'),
    },
  })
