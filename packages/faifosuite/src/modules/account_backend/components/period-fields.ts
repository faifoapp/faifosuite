// The from and to dates every accounting report is asked for.
import type { Translator } from '@faifoapp/ketjs'
import type { PageField } from './page-data.ts'

export type Period = { dateFrom: string; dateTo: string; inverted: boolean }

export const PERIOD_PARAMS = ['dateFrom', 'dateTo'] as const

export const periodOf = (url: URL): Period => {
  const dateFrom = url.searchParams.get('dateFrom') ?? ''
  const dateTo = url.searchParams.get('dateTo') ?? ''
  return { dateFrom, dateTo, inverted: Boolean(dateFrom && dateTo && dateFrom > dateTo) }
}

/** A side left empty is no bound. */
export const periodInput = ({ dateFrom, dateTo }: Period) => ({
  ...(dateFrom ? { dateFrom } : {}),
  ...(dateTo ? { dateTo } : {}),
})

export const periodError = (_: Translator, period: Period) =>
  period.inverted ? _('account_backend.trial.filter.rangeError') : null

export const periodFields = (
  _: Translator,
  period: Period,
  options: { required?: boolean } = {},
): PageField[] =>
  PERIOD_PARAMS.map((name) => ({
    name,
    type: 'date',
    label: _(`account_backend.field.${name}`),
    value: period[name],
    error: periodError(_, period),
    required: options.required,
  }))
