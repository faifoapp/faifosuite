import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { modalForm } from '../../../../ui/page-kit.ts'
import type { FormField, FormOption } from '../../../../ui/page-kit.ts'

export type LocationCreateModalOptions = {
  warehouses: FormOption[]
  parents: FormOption[]
  /** Locale-aware endpoint supplied by the route. */
  action: string
  /** Locale-aware location-list destination supplied by the route. */
  cancelHref: string
  errors?: readonly string[]
}

const selectionLabel = (_: Translator, group: string, value: string): string => {
  const key = `stock_backend.${group}.${value}`
  return _.resolves(key) ? _(key) : value
}

const usageOptions = (_: Translator): FormOption[] =>
  ['internal', 'view', 'supplier', 'customer', 'inventory', 'production', 'transit', 'scrap'].map(
    (value) => ({
      value,
      label: selectionLabel(_, 'usage', value),
    }),
  )

const locationFields = (_: Translator, options: LocationCreateModalOptions): FormField[] => [
  {
    name: 'name',
    label: _('stock_backend.location.field.name'),
    placeholder: _('stock_backend.location.field.name.placeholder'),
    required: true,
  },
  {
    name: 'parentId',
    label: _('stock_backend.field.parentLocation'),
    type: 'select',
    options: [{ value: '', label: '—' }, ...options.parents],
  },
  {
    name: 'usage',
    label: _('stock_backend.field.usage'),
    type: 'select',
    value: 'internal',
    options: usageOptions(_),
    required: true,
    help: _('stock_backend.location.field.usage.help'),
  },
  {
    name: 'warehouseId',
    label: _('stock_backend.field.warehouse'),
    type: 'select',
    options: [{ value: '', label: '—' }, ...options.warehouses],
    help: _('stock_backend.location.field.warehouse.help'),
  },
]

export const locationCreateModal = (_: Translator, options: LocationCreateModalOptions): TemplateResult =>
  modalForm({
    id: 'location-create',
    title: _('stock_backend.location.create.title'),
    closeHref: options.cancelHref,
    closeLabel: _('stock_backend.action.cancel'),
    presentation: 'dialog',
    form: {
      id: 'location-create-form',
      scope: 'location-create',
      action: options.action,
      submit: _('stock_backend.action.create'),
      submitVariant: 'primary',
      errors: options.errors,
      fields: locationFields(_, options),
      cancelHref: options.cancelHref,
      cancelLabel: _('stock_backend.action.cancel'),
    },
  })
