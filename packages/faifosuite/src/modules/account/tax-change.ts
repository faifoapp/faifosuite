import type { Ctx, Row } from '@faifoapp/ketjs'
import { companyCivilDate } from '../company/civil-date.ts'

/**
 * A tax that gives way to another from a day.
 *
 * When the law changes a rate, the accountant says once "from this day tax A is tax B". The
 * change is held on tax A and read when a document picks its tax, so every product that
 * carries A follows, including one imported later that still names A, and nothing rewrites
 * products or documents. The day compared is the document's own.
 */
export const dayOf = (value: unknown): string | null =>
  value == null || value === '' ? null : String(value).slice(0, 10)

/** Whether a tax applies to a document dated `date` (YYYY-MM-DD); both ends are inclusive. */
export const taxInEffect = (tax: Row, date: string): boolean => {
  const from = dayOf(tax.validFrom)
  const to = dayOf(tax.validTo)
  return (from === null || from <= date) && (to === null || date <= to)
}

/** The civil day `days` away from a day; both are YYYY-MM-DD. */
export const shiftDay = (day: string, days: number): string =>
  new Date(Date.parse(`${day}T00:00:00.000Z`) + days * 86_400_000).toISOString().slice(0, 10)

type Taxes = (id: string) => Promise<Row | undefined>
const held =
  (ctx: Ctx): Taxes =>
  async (id) =>
    (await ctx.db.select('account.Tax', { id }))[0]

/** A reader over taxes already loaded, for a caller that asks about many products. */
export const heldTaxes = (rows: readonly Row[]): Taxes => {
  const byId = new Map(rows.map((row) => [String(row.id), row]))
  return async (id) => byId.get(id)
}

/**
 * The tax that stands for `taxId` on a day. Each change followed starts later than the one
 * before it, so a rate that returns to an earlier tax ends instead of going round. `after`
 * skips the changes a document had already seen on that day.
 */
export async function followTax(
  read: Taxes,
  taxId: unknown,
  day: string,
  after: string = '',
): Promise<string> {
  let id = String(taxId)
  let since = after
  for (;;) {
    const tax = await read(id)
    const from = dayOf(tax?.successorFrom)
    if (!tax?.successorId || !from || from > day || from <= since) return id
    since = from
    id = String(tax.successorId)
  }
}

/** The tax that stands for `taxId` on a day (YYYY-MM-DD). */
export const taxOn = (ctx: Ctx, taxId: unknown, day: string) => followTax(held(ctx), taxId, day)

/**
 * The taxes of a line written on one day, for a document dated another: an order of 31/12
 * invoiced on 01/01. A change that started in between applies. A tax someone chose after a
 * change stays while it is still in effect; one that has ended follows its changes in full.
 */
export async function carryTaxes(
  ctx: Ctx,
  taxIds: readonly unknown[],
  from: string,
  to: string,
): Promise<string[]> {
  const read = held(ctx)
  const carried: string[] = []
  for (const taxId of taxIds) {
    let id = await followTax(read, taxId, to, from)
    const tax = await read(id)
    if (tax && !taxInEffect(tax, to)) id = await followTax(read, taxId, to)
    if (!carried.includes(id)) carried.push(id)
  }
  return carried
}

/** The civil day of a document: its own date in the company's timezone, today without one. */
export async function documentDay(ctx: Ctx, value?: unknown): Promise<string> {
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/u.test(value)) return value
  return companyCivilDate(ctx, value == null || value === '' ? new Date() : (value as string | Date))
}

/**
 * The last day a product carrying `taxId` can be invoiced, following the changes chosen for
 * it; null when no end is in sight. A day before `today` means it cannot be invoiced now.
 */
export async function lastTaxedDay(read: Taxes, taxId: unknown, today: string): Promise<string | null> {
  let day = today
  let id = await followTax(read, taxId, day)
  for (;;) {
    const tax = await read(id)
    if (!tax || tax.active === false || !taxInEffect(tax, day)) return shiftDay(day, -1)
    const ends = dayOf(tax.validTo)
    const from = dayOf(tax.successorFrom)
    if (!tax.successorId || !from || from <= day || (ends !== null && from > shiftDay(ends, 1))) return ends
    day = from
    id = await followTax(read, taxId, day)
  }
}
