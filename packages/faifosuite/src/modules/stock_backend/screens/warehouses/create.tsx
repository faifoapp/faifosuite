import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { modalForm } from '../../../../ui/page-kit.ts'
import type { FormField } from '../../../../ui/page-kit.ts'

export type WarehouseCreateModalOptions = {
  /** Locale-aware endpoint supplied by the route. */
  action: string
  /** Locale-aware warehouse-list destination supplied by the route. */
  cancelHref: string
  errors?: readonly string[]
}

const selectionLabel = (_: Translator, group: string, value: string): string => {
  const key = `stock_backend.${group}.${value}`
  return _.resolves(key) ? _(key) : value
}

const warehouseFields = (_: Translator): FormField[] => [
  {
    name: 'name',
    label: _('stock_backend.warehouse.field.name'),
    placeholder: _('stock_backend.warehouse.field.name.placeholder'),
    required: true,
  },
  {
    name: 'code',
    label: _('stock_backend.warehouse.field.code'),
    placeholder: _('stock_backend.warehouse.field.code.placeholder'),
    help: _('stock_backend.warehouse.field.code.help'),
    required: true,
  },
  {
    name: 'receptionSteps',
    label: _('stock_backend.field.receptionSteps'),
    type: 'radio',
    value: 'one_step',
    options: ['one_step', 'two_steps', 'three_steps'].map((value) => ({
      value,
      label: selectionLabel(_, 'receptionSteps', value),
    })),
    span: 'full',
  },
  {
    name: 'deliverySteps',
    label: _('stock_backend.field.deliverySteps'),
    type: 'radio',
    value: 'ship_only',
    options: ['ship_only', 'pick_ship', 'pick_pack_ship'].map((value) => ({
      value,
      label: selectionLabel(_, 'deliverySteps', value),
    })),
    span: 'full',
  },
]

export const warehouseCreateModal = (_: Translator, options: WarehouseCreateModalOptions): TemplateResult =>
  modalForm({
    id: 'warehouse-create',
    title: _('stock_backend.warehouse.create.title'),
    closeHref: options.cancelHref,
    closeLabel: _('stock_backend.action.cancel'),
    presentation: 'dialog',
    form: {
      id: 'warehouse-create-form',
      scope: 'warehouse-create',
      action: options.action,
      submit: _('stock_backend.action.create'),
      submitVariant: 'primary',
      errors: options.errors,
      fields: warehouseFields(_).map((field) => ({ ...field, span: 'full' })),
      cancelHref: options.cancelHref,
      cancelLabel: _('stock_backend.action.cancel'),
    },
  })
