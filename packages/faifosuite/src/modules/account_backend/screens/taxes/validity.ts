import type { Translator } from '@faifoapp/ketjs'

/** When a tax applies, in words; a side left empty is open-ended. */
export const taxValidity = (_: Translator, row: Record<string, unknown>): string => {
  const from = row.validFrom ? String(row.validFrom).slice(0, 10) : null
  const to = row.validTo ? String(row.validTo).slice(0, 10) : null
  if (from && to) return _('account_backend.validity.range', { from, to })
  if (from) return _('account_backend.validity.from', { from })
  if (to) return _('account_backend.validity.to', { to })
  return _('account_backend.validity.always')
}
