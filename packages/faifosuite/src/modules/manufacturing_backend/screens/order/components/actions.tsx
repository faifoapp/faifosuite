import type { Translator } from '@faifoapp/ketjs'
import { badge } from '../../../../../ui/primitives.tsx'

export const stateBadge = (_: Translator, value: unknown, work = false) => {
  const state = String(value ?? '')
  const key = work && _.resolves(`manufacturing_backend.workState.${state}`) ? 'workState' : 'state'
  return badge(
    _.resolves(`manufacturing_backend.${key}.${state}`) ? _(`manufacturing_backend.${key}.${state}`) : state,
    state === 'done'
      ? 'positive'
      : state === 'cancelled'
        ? 'danger'
        : state === 'in_progress'
          ? 'warning'
          : 'neutral',
    state,
  )
}

/**
 * Header actions. Once some output is recorded the order closes from its output section instead,
 * which asks what happens to the rest; booking everything at once is only for an untouched order.
 */
export const orderActions = (_: Translator, state: unknown, produced: number) =>
  produced > 0 && state !== 'draft'
    ? []
    : state === 'draft'
      ? [{ value: 'confirm', label: _('manufacturing_backend.action.confirm'), variant: 'primary' as const }]
      : state === 'confirmed'
        ? [
            { value: 'start', label: _('manufacturing_backend.action.start'), variant: 'primary' as const },
            {
              value: 'complete',
              label: _('manufacturing_backend.action.complete'),
              variant: 'secondary' as const,
            },
          ]
        : state === 'in_progress'
          ? [
              {
                value: 'complete',
                label: _('manufacturing_backend.action.complete'),
                variant: 'primary' as const,
              },
            ]
          : []

export const workActions = (_: Translator, state: unknown) =>
  state === 'ready' || state === 'paused'
    ? [
        {
          value: 'start-work',
          label: _('manufacturing_backend.action.start'),
          variant: 'primary' as const,
        },
      ]
    : state === 'in_progress'
      ? [
          {
            value: 'pause-work',
            label: _('manufacturing_backend.action.pause'),
            variant: 'secondary' as const,
          },
          {
            value: 'finish-work',
            label: _('manufacturing_backend.action.finish'),
            variant: 'primary' as const,
          },
        ]
      : []
