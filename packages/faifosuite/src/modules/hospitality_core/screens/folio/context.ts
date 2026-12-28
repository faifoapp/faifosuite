// What every part of the folio page reads: its data, the words it draws and which commands stand open.
import { compareDecimals } from '../../../account/money.ts'
import { formatMoney } from '../../../../ui/money-format.ts'
import type { RecordContext } from '../../../../ui/client/record-runtime.tsx'
import { chargeDescription } from '../../records/charge-description.ts'

export type Row = Record<string, unknown>
export type Page = { rows: Row[]; page: number; pages: number; total: number }
export type FolioPageData = {
  record: Row
  finance: Row | null
  can: Record<string, boolean>
  locale: string
  commandKey: string
  backHref: string
  refreshHref: string
  scope: string
}
export type Context = RecordContext<FolioPageData>
export const row = (v: unknown) => (v ?? {}) as Row
export const shown = (v: unknown) => (v == null || v === '' ? '—' : String(v))
export const tr = (c: Context, key: string) => c.t(`hospitality_core.${key}`)
export const bill = (c: Context, key: string) => c.t(`hospitality_billing.workspace.${key}`)
export const label = (c: Context, key: string) => tr(c, `folioPage.${key}`)
export const money = (c: Context, v: unknown) =>
  formatMoney({ locale: c.data.locale }, Number(v ?? 0), c.data.record.currency, {
    maximumFractionDigits: 2,
  })
export const time = (c: Context, v: unknown) =>
  v
    ? new Intl.DateTimeFormat(c.data.locale, {
        dateStyle: 'short',
        timeStyle: 'short',
        timeZone: String(row(c.data.record.property).timezone),
      }).format(new Date(String(v)))
    : '—'
export const selected = (c: Context) => row(c.data.record.selectedCharge)
export const url = (c: Context, params: Record<string, string>) => {
  const target = new URL(c.data.refreshHref, 'http://hospitality.local')
  for (const [key, value] of Object.entries(params)) target.searchParams.set(key, value)
  return target.pathname + target.search
}
export const receipt = (c: Context, action: string) => ({
  folioId: c.id,
  expectedVersion: Number(c.data.record.version ?? 0),
  requestKey: `${c.data.commandKey}:${action}`,
})
export const allowed = (c: Context, action: string) => {
  if (!c.data.can[action] || row(c.data.record.property).closingDate) return false
  if (action === 'invoice')
    return c.data.record.state === 'closed' && c.data.finance && !c.data.finance.moveId
  if (action === 'payment')
    return (
      c.data.record.state !== 'cancelled' &&
      c.data.finance &&
      c.data.finance.balanceKnown !== false &&
      compareDecimals(String(c.data.finance.balance ?? '0'), '0') > 0
    )
  return c.data.record.state === 'open'
}
export const chargeName = (c: Context, charge: Row) =>
  chargeDescription(c.t, { type: String(charge.type), description: shown(charge.description) })
