import type { Translator } from '@faifoapp/ketjs'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Notice } from '../../../../ui/page-kit.ts'

export type CleaningTaskRow = {
  id: string
  code: string
  propertyId: string
  roomId: string
  stayId?: string | null
  taskType: string
  priority: string
  state: string
  requestedAt: string
  startedAt?: string | null
  doneAt?: string | null
  notes?: string | null
  room?: { code?: string; name?: string; status?: string } | null
  property?: { code?: string; name?: string } | null
  stay?: { code?: string } | null
  assigneeId?: string | null
  assigneeName?: string | null
}

export type CleaningTaskSummary = {
  todo: number
  inProgress: number
  done: number
  cancelled: number
}

export const cleaningTaskFeedback = (
  _: Translator,
  status?: string | null,
  errors: readonly string[] = [],
): TemplateResult | null => {
  if (status === 'started' || status === 'completed' || status === 'cancelled')
    return (
      <Notice
        title={_(`hospitality_core.housekeeping.feedback.${status}`)}
        message={_(`hospitality_core.housekeeping.feedback.${status}Hint`)}
        tone={status === 'cancelled' ? 'warning' : 'positive'}
      />
    )
  if (errors.length)
    return <Notice title={_('hospitality_core.feedback.invalid')} message={errors.join(' ')} tone="danger" />
  return null
}
