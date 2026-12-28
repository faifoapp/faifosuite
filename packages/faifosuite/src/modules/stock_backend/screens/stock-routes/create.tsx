import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { modalForm } from '../../../../ui/page-kit.ts'
import type { FormField } from '../../../../ui/page-kit.ts'

export type StockRouteCreateModalOptions = {
  /** Locale-aware endpoint supplied by the route. */
  action: string
  /** Locale-aware supply-route list destination supplied by the route. */
  cancelHref: string
  errors?: readonly string[]
}

const stockRouteFields = (_: Translator): FormField[] => [
  {
    name: 'name',
    label: _('stock_backend.stockRoute.field.name'),
    placeholder: _('stock_backend.stockRoute.field.name.placeholder'),
    required: true,
  },
  {
    name: 'sequence',
    label: _('stock_backend.field.sequence'),
    type: 'number',
    value: 10,
    help: _('stock_backend.stockRoute.field.sequence.help'),
  },
]

export const stockRouteCreateModal = (_: Translator, options: StockRouteCreateModalOptions): TemplateResult =>
  modalForm({
    id: 'stock-route-create',
    title: _('stock_backend.stockRoute.create.title'),
    closeHref: options.cancelHref,
    closeLabel: _('stock_backend.action.cancel'),
    presentation: 'dialog',
    size: 'small',
    form: {
      id: 'stock-route-create-form',
      scope: 'stock-route-create',
      action: options.action,
      submit: _('stock_backend.action.create'),
      submitVariant: 'primary',
      errors: options.errors,
      fields: stockRouteFields(_).map((field) => ({ ...field, span: 'full' })),
      cancelHref: options.cancelHref,
      cancelLabel: _('stock_backend.action.cancel'),
    },
  })
