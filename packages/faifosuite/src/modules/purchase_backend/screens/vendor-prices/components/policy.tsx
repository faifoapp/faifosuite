import type { Translator } from '@faifoapp/ketjs'
import type { JSXChild, TemplateResult } from '@faifoapp/ketjs-view'
import { modalForm } from '../../../../../ui/modal.tsx'
import { PURCHASE_METHODS } from '../../../../purchase/types.ts'
import { labelOf } from '../../shared.tsx'

export type BillingPolicyForm = {
  action: string
  closeHref: string
  templates: { value: string; label: string }[]
  /** The searching product picker. */
  control: JSXChild
  /** The field a refused save named. */
  invalid: string | null
}

/** Which quantity a vendor bill follows for one product: what was ordered or what was received. */
export const billingPolicyModal = (_: Translator, form: BillingPolicyForm): TemplateResult =>
  modalForm({
    id: 'purchase-billing-policy',
    title: _('purchase_backend.method.title'),
    closeHref: form.closeHref,
    closeLabel: _('purchase_backend.action.cancel'),
    presentation: 'dialog',
    size: 'small',
    form: {
      id: 'purchase-billing-policy-form',
      scope: 'purchase-billing-policy',
      action: form.action,
      inPlace: { unknownResult: _('purchase_backend.feedback.unknownResult') },
      hidden: { action: 'method' },
      submit: _('purchase_backend.action.saveMethod'),
      submitVariant: 'primary',
      cancelHref: form.closeHref,
      cancelLabel: _('purchase_backend.action.cancel'),
      errors: form.invalid ? [_('purchase_backend.feedback.rejectedHint')] : undefined,
      fields: [
        {
          name: 'templateId',
          label: _('purchase_backend.field.template'),
          type: 'select',
          options: form.templates,
          required: true,
          control: form.control,
          span: 'full',
        },
        {
          name: 'purchaseMethod',
          label: _('purchase_backend.field.purchaseMethod'),
          type: 'select',
          options: PURCHASE_METHODS.map((value) => ({ value, label: labelOf(_, 'purchaseMethod', value) })),
          span: 'full',
        },
      ],
    },
  })
