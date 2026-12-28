import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { modalForm } from '../../../../../ui/modal.tsx'
import type { PricelistValues } from '../../shared.ts'

export type PricelistCreateOptions = {
  action: string
  closeHref: string
  values: PricelistValues
  errors?: readonly string[]
  /** What the server refused, on the field it refused. */
  fieldErrors?: Record<string, string>
}

export const pricelistCreateModal = (_: Translator, options: PricelistCreateOptions): TemplateResult =>
  modalForm({
    id: 'pricing-pricelist-create',
    title: _('pricing_backend.create.title'),
    description: _('pricing_backend.create.hint'),
    closeHref: options.closeHref,
    closeLabel: _('pricing_backend.action.cancel'),
    presentation: 'dialog',
    size: 'small',
    form: {
      id: 'pricelist-create-form',
      scope: 'pricing-pricelist-create',
      action: options.action,
      inPlace: { unknownResult: _('pricing_backend.create.unknownResult') },
      hidden: { action: 'create', ...(options.values.id ? { id: options.values.id } : {}) },
      submit: _('pricing_backend.action.create'),
      submitVariant: 'primary',
      cancelHref: options.closeHref,
      cancelLabel: _('pricing_backend.action.cancel'),
      errors: options.errors,
      fields: [
        {
          name: 'name',
          label: _('pricing_backend.col.name'),
          value: options.values.name,
          required: true,
          error: options.fieldErrors?.name,
          span: 'full',
        },
        {
          name: 'sequence',
          label: _('pricing_backend.col.sequence'),
          type: 'number',
          value: options.values.sequence ?? 16,
          error: options.fieldErrors?.sequence,
          span: 'full',
        },
      ],
    },
  })
