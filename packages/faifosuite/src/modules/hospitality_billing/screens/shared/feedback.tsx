import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Notice } from '../../../../ui/index.ts'

export const feedback = (_: Translator, state?: string | null): TemplateResult | null => {
  if (state === 'saved')
    return (
      <Notice
        title={_('hospitality_billing.feedback.saved')}
        message={_('hospitality_billing.feedback.savedHint')}
        tone="positive"
      />
    )
  if (state === 'invoiced')
    return (
      <Notice
        title={_('hospitality_billing.feedback.invoiced')}
        message={_('hospitality_billing.feedback.invoicedHint')}
        tone="positive"
      />
    )
  if (state === 'paid')
    return (
      <Notice
        title={_('hospitality_billing.feedback.paid')}
        message={_('hospitality_billing.feedback.paidHint')}
        tone="positive"
      />
    )
  if (state === 'queued')
    return (
      <Notice
        title={_('hospitality_billing.feedback.queued')}
        message={_('hospitality_billing.feedback.queuedHint')}
        tone="info"
      />
    )
  if (state === 'invalid')
    return (
      <Notice
        title={_('hospitality_billing.feedback.invalid')}
        message={_('hospitality_billing.feedback.invalidHint')}
        tone="danger"
      />
    )
  return null
}
