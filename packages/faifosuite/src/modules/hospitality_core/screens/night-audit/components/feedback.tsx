// What the last command of the page did, read from the address it returned to.
import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Notice } from '../../../../../ui/page-kit.ts'

export const nightAuditFeedback = (_: Translator, status: string | null): TemplateResult | null => {
  if (status === 'queued')
    return (
      <Notice
        title={_('hospitality_core.nightAudit.feedback.queued')}
        message={_('hospitality_core.nightAudit.feedback.queuedHint')}
        tone="positive"
      />
    )
  if (status === 'invalid')
    return (
      <Notice
        title={_('hospitality_core.feedback.invalid')}
        message={_('hospitality_core.nightAudit.feedback.invalidHint')}
        tone="danger"
      />
    )
  return null
}
