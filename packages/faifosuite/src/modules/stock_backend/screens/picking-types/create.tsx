import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { modalForm } from '../../../../ui/page-kit.ts'
import type { FormField, FormOption } from '../../../../ui/page-kit.ts'

export type PickingTypeCreateModalOptions = {
  warehouses: FormOption[]
  locations: FormOption[]
  /** Locale-aware create endpoint supplied by the route. */
  action: string
  /** Locale-aware `/admin/stock/picking-types` destination supplied by the route. */
  cancelHref: string
  errors?: readonly string[]
}

const selectionLabel = (_: Translator, group: string, value: string): string => {
  const key = `stock_backend.${group}.${value}`
  return _.resolves(key) ? _(key) : value
}

const selectionOptions = (_: Translator, group: string, values: readonly string[]): FormOption[] =>
  values.map((value) => ({ value, label: selectionLabel(_, group, value) }))

const pickingTypeFields = (_: Translator, options: PickingTypeCreateModalOptions): FormField[] => [
  {
    name: 'name',
    label: _('stock_backend.pickingType.field.name'),
    placeholder: _('stock_backend.pickingType.field.name.placeholder'),
    required: true,
  },
  {
    name: 'code',
    label: _('stock_backend.pickingType.field.code'),
    type: 'radio',
    value: 'internal',
    options: selectionOptions(_, 'pickingType', ['incoming', 'outgoing', 'internal']),
    required: true,
    span: 'full',
  },
  {
    name: 'warehouseId',
    label: _('stock_backend.field.warehouse'),
    type: 'select',
    options: options.warehouses,
    required: true,
  },
  {
    name: 'createBackorder',
    label: _('stock_backend.field.backorder'),
    type: 'select',
    value: 'ask',
    options: selectionOptions(_, 'backorder', ['ask', 'always', 'never']),
    required: true,
    help: _('stock_backend.pickingType.field.backorder.help'),
  },
  {
    name: 'defaultLocationSrcId',
    label: _('stock_backend.field.sourceLocation'),
    type: 'select',
    options: options.locations,
    required: true,
  },
  {
    name: 'defaultLocationDestId',
    label: _('stock_backend.field.destinationLocation'),
    type: 'select',
    options: options.locations,
    required: true,
  },
]

export const pickingTypeCreateModal = (
  _: Translator,
  options: PickingTypeCreateModalOptions,
): TemplateResult =>
  modalForm({
    id: 'picking-type-create',
    title: _('stock_backend.pickingType.create.title'),
    closeHref: options.cancelHref,
    closeLabel: _('stock_backend.action.cancel'),
    form: {
      id: 'picking-type-create-form',
      scope: 'picking-type-create',
      action: options.action,
      submit: _('stock_backend.action.create'),
      submitVariant: 'primary',
      errors: options.errors,
      fields: pickingTypeFields(_, options).map((field) => ({ ...field, span: 'full' })),
      cancelHref: options.cancelHref,
      cancelLabel: _('stock_backend.action.cancel'),
    },
  })
