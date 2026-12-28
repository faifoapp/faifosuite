import type { Translator } from '@faifoapp/ketjs'
import type { AnyRow } from '../../../backend/screen.ts'
import { selectionLabel } from '../page-route.ts'

/** Routes and rules a warehouse generates keep seeded names; the reader sees them in their language. */
export const localizedRouteName = (_: Translator, row: AnyRow): string => {
  const raw = String(row.name)
  const separator = raw.lastIndexOf(': ')
  const suffix = separator >= 0 ? raw.slice(separator + 2) : ''
  const group = String(row.id).endsWith(':receipt-route')
    ? 'receptionSteps'
    : String(row.id).endsWith(':delivery-route')
      ? 'deliverySteps'
      : ''
  const generated =
    (group === 'receptionSteps' && ['one_step', 'two_steps', 'three_steps'].includes(suffix)) ||
    (group === 'deliverySteps' && ['ship_only', 'pick_ship', 'pick_pack_ship'].includes(suffix))
  return generated ? `${raw.slice(0, separator)}: ${selectionLabel(_, group, suffix)}` : raw
}

export const localizedRuleName = (_: Translator, row: AnyRow): string => {
  const parts = String(row.id).split(':')
  const flow = parts.at(-2)
  const suffix = parts.at(-1) ?? ''
  const group = flow === 'receipt' ? 'record.receiptRule' : flow === 'delivery' ? 'record.deliveryRule' : ''
  const key = group ? `stock_backend.${group}.${suffix}` : ''
  return key && _.resolves(key) ? _(key) : String(row.name)
}
