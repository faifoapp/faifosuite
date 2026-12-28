import type { Row } from '@faifoapp/ketjs'

export const shelfLifeFields = [
  'shelfLifeMonths',
  'shelfLifeDays',
  'bestBeforeDays',
  'removalDays',
  'alertDays',
] as const
export const shelfLifeInput = Object.fromEntries(shelfLifeFields.map((field) => [field, 'int?']))
export const lotDateFields = [
  'manufacturingDate',
  'expirationDate',
  'bestBeforeDate',
  'removalDate',
  'alertDate',
] as const
export const lotDateInput = Object.fromEntries(lotDateFields.map((field) => [field, 'datetime?']))
const offsetFields = {
  bestBeforeDate: 'bestBeforeDays',
  removalDate: 'removalDays',
  alertDate: 'alertDays',
} as const
const DAY = 86_400_000

export const lotRefusal = (field: string, code: string) => ({
  ok: false,
  errors: [{ field, code: `stock.error.${code}` }],
})
export class LotRefused extends Error {
  readonly result: Row
  constructor(field: string, code: string) {
    super(code)
    this.result = lotRefusal(field, code)
  }
}

/** Empty settings stay empty; existing lots are never rewritten by product setup. */
export function shelfLifePatch(args: Row): Row {
  const patch: Row = {}
  for (const field of shelfLifeFields) {
    if (!Object.hasOwn(args, field)) continue
    const value = args[field] == null || args[field] === '' ? null : Number(args[field])
    const [min, max] = field === 'shelfLifeMonths' ? [1, 120] : [field === 'shelfLifeDays' ? 1 : 0, 36500]
    if (value !== null && (!Number.isSafeInteger(value) || value < min! || value > max!))
      throw new LotRefused(
        field,
        field === 'shelfLifeMonths' || field === 'shelfLifeDays' ? field : 'shelfLifeOffset',
      )
    patch[field] = value
  }
  return patch
}

/** Calendar months, UTC, clamped to the last day rather than overflowing into another month. */
export function addShelfLifeMonths(value: string, months: number): string {
  const date = new Date(value)
  const day = date.getUTCDate()
  date.setUTCDate(1)
  date.setUTCMonth(date.getUTCMonth() + months)
  const end = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 0)).getUTCDate()
  date.setUTCDate(Math.min(day, end))
  return date.toISOString()
}
/** A new lot's expiry from its product: the days setting when given, else the months one. */
export function addShelfLife(value: string, template: Row): string | null {
  if (template.shelfLifeDays)
    return new Date(new Date(value).getTime() + Number(template.shelfLifeDays) * DAY).toISOString()
  return template.shelfLifeMonths ? addShelfLifeMonths(value, Number(template.shelfLifeMonths)) : null
}
const instant = (value: unknown): string | null => {
  if (value == null || value === '') return null
  const date = new Date(String(value))
  if (!Number.isFinite(date.getTime())) throw new LotRefused('expirationDate', 'lotDate')
  return date.toISOString()
}

/** Track generated values so shifting expiry preserves every explicitly overridden date. */
export function lotDatePatch(args: Row, existing: Row | undefined, template: Row): Row {
  const patch: Row = {}
  const automatic = { ...((existing?.automaticDates as Record<string, unknown> | null) ?? {}) }
  for (const field of lotDateFields) if (Object.hasOwn(args, field)) patch[field] = instant(args[field])
  const manufacture =
    patch.manufacturingDate !== undefined ? patch.manufacturingDate : existing?.manufacturingDate
  const shelfExpiry = !existing && manufacture ? addShelfLife(String(manufacture), template) : null
  if (shelfExpiry && !patch.expirationDate) {
    patch.expirationDate = shelfExpiry
    automatic.expirationDate = shelfExpiry
  }
  const expiry = patch.expirationDate !== undefined ? patch.expirationDate : existing?.expirationDate
  if (manufacture && expiry && new Date(String(manufacture)).getTime() >= new Date(String(expiry)).getTime())
    throw new LotRefused('expirationDate', 'lotDateOrder')
  const expiryChanged = instant(expiry) !== instant(existing?.expirationDate)
  for (const [field, setting] of Object.entries(offsetFields)) {
    if (Object.hasOwn(args, field) && instant(args[field]) !== instant(existing?.[field])) {
      delete automatic[field]
      continue
    }
    const held = existing?.[field]
    if ((!existing || expiryChanged) && (!held || instant(held) === instant(automatic[field]))) {
      patch[field] =
        expiry && template[setting] != null
          ? new Date(new Date(String(expiry)).getTime() - Number(template[setting]) * DAY).toISOString()
          : null
      automatic[field] = patch[field]
    }
  }
  for (const field of Object.keys(offsetFields)) {
    const next = patch[field] !== undefined ? patch[field] : existing?.[field]
    if (next && expiry && new Date(String(next)).getTime() > new Date(String(expiry)).getTime())
      throw new LotRefused(field, 'lotDateOrder')
  }
  patch.automaticDates = automatic
  return patch
}

export function lotAvailable(lot: Row | undefined, at = Date.now()): boolean {
  if (!lot || lot.active === false || lot.quarantined === true) return false
  return ['expirationDate', 'removalDate'].every(
    (field) => !lot[field] || new Date(String(lot[field])).getTime() > at,
  )
}

export const fefoTime = (lot: Row | undefined): number => {
  const value = lot?.removalDate ?? lot?.expirationDate
  return value ? new Date(String(value)).getTime() : Number.POSITIVE_INFINITY
}
