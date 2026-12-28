import { formatDateTime } from '../../../../ui/format.ts'
import type { TemplateResult } from '@faifoapp/ketjs-view'
import { Notice, linkButton } from '../../../../ui/page-kit.ts'
import type { Translator } from '@faifoapp/ketjs'

export const workflowTone = (status: string): 'positive' | 'warning' | 'danger' | 'info' | 'neutral' => {
  if (status === 'confirmed' || status === 'checked_in' || status === 'open') return 'positive'
  if (status === 'draft') return 'warning'
  if (status === 'cancelled' || status === 'no_show') return 'danger'
  if (status === 'checked_out' || status === 'closed') return 'neutral'
  return 'info'
}

export const noticeTone = (state: string): 'positive' | 'warning' | 'info' | 'neutral' => {
  if (state === 'attention') return 'warning'
  if (state === 'ready' || state === 'submitted') return 'info'
  if (state === 'confirmed') return 'positive'
  return 'neutral'
}

export const calendarDate = (value: string, locale: string, timezone: string): string =>
  formatDateTime(locale, new Date(value), {
    timeZone: timezone,
    day: '2-digit',
    month: '2-digit',
  })

export const dateTime = (value: string, locale: string, timezone: string): string =>
  formatDateTime(locale, new Date(value), {
    timeZone: timezone,
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })

/**
 * An empty screen that names the missing prerequisite should also open it.
 * Telling an operator "create a property first" and then leaving them to find
 * the menu is how a set-up flow turns into a scavenger hunt.
 */
export const setupAction = (label: string, href: string): TemplateResult =>
  linkButton({ label, href, variant: 'primary' })

export type Choice = { id: string; code?: string; name: string; propertyId?: string }

export const choices = (rows: readonly Choice[]) =>
  rows.map((row) => ({
    value: row.id,
    label: `${row.code ? `${row.code} · ` : ''}${row.name}`,
  }))

export const feedback = (_: Translator, state?: string | null): TemplateResult | null => {
  if (state === 'saved')
    return (
      <Notice
        title={_('hospitality_core.feedback.saved')}
        message={_('hospitality_core.feedback.savedHint')}
        tone="positive"
      />
    )
  if (state === 'invalid')
    return (
      <Notice
        title={_('hospitality_core.feedback.invalid')}
        message={_('hospitality_core.feedback.invalidHint')}
        tone="danger"
      />
    )
  return null
}
