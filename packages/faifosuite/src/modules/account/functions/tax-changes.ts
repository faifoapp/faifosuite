import { defineFn, isDateText } from '@faifoapp/ketjs'
import type { Ctx, FnSpec, Row } from '@faifoapp/ketjs'
import { companyCivilDate } from '../../company/civil-date.ts'
import { invalid } from '../validation.ts'
import { saveHeldSetting, settingRevision } from '../versions.ts'
import { dayOf, followTax, heldTaxes, lastTaxedDay, shiftDay, taxInEffect } from '../tax-change.ts'

/** How far ahead a rate that ends is reported, when the caller names no day. */
export const TAX_ENDING_DAYS = 60
/** Most products a preview or a report names; the counts are always complete. */
const NAMED_PRODUCTS = 200

type Carried = { templateId: string; name: string; buyer: 'standard' | 'organisation'; taxId: string }

/** Every tax an active product of this company carries: its own, and the one for organisations. */
async function carriedTaxes(ctx: Ctx): Promise<Carried[]> {
  const mappings = await ctx.db.select('account.ProductTax')
  if (!mappings.length) return []
  const names = new Map(
    (await ctx.db.select('product.Template', { active: true })).map((row) => [
      String(row.id),
      String(row.name),
    ]),
  )
  return mappings
    .flatMap((mapping) => {
      const templateId = String(mapping.templateId)
      const name = names.get(templateId)
      if (name === undefined) return []
      const of = (buyer: Carried['buyer'], taxId: unknown): Carried[] =>
        taxId ? [{ templateId, name, buyer, taxId: String(taxId) }] : []
      return [...of('standard', mapping.taxId), ...of('organisation', mapping.organisationTaxId)]
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.templateId.localeCompare(b.templateId))
}

const productsOf = (rows: readonly Carried[]) => new Set(rows.map((row) => row.templateId)).size

/**
 * What a change would do, and whether it may be made. The same reading answers the preview and
 * guards the write, so the number confirmed is the number that changes.
 */
async function planTaxChange(ctx: Ctx, args: Row) {
  if (!isDateText(args.effectiveFrom)) return invalid('effectiveFrom', 'taxChangeDateInvalid')
  const effectiveFrom = args.effectiveFrom
  const taxes = await ctx.db.select('account.Tax')
  const read = heldTaxes(taxes)
  const from = await read(String(args.fromTaxId))
  const to = await read(String(args.toTaxId))
  if (!from) return invalid('fromTaxId', 'taxMissing')
  if (!to || to.active === false) return invalid('toTaxId', 'taxMissing')
  if (from.id === to.id) return invalid('toTaxId', 'taxChangeSame')
  for (const [field, tax] of [
    ['fromTaxId', from],
    ['toTaxId', to],
  ] as const)
    if (!['sale', 'none'].includes(String(tax.typeTaxUse)))
      return invalid(field, 'taxDirectionMismatch', { name: tax.name })
  if (!taxInEffect(to, effectiveFrom))
    return invalid('toTaxId', 'taxOutOfEffect', { name: to.name, date: effectiveFrom })

  const today = await companyCivilDate(ctx)
  const dayBefore = shiftDay(effectiveFrom, -1)
  const nameOf = async (id: string) => String((await read(id))?.name ?? id)
  // The new tax must itself stand on that day, now and once later changes are known.
  const standing = await followTax(read, to.id, effectiveFrom)
  if (standing !== String(to.id))
    return invalid('toTaxId', 'taxChangeTargetReplaced', { name: to.name, next: await nameOf(standing) })
  // A tax that has already given way is changed at the tax now in its place, or corrected from a
  // day that has come; a later day would bring the old rate back until then.
  if (dayOf(from.successorFrom) !== null && dayOf(from.successorFrom)! <= today && effectiveFrom > today) {
    const now = await followTax(read, from.id, dayBefore)
    if (now !== String(from.id))
      return invalid('fromTaxId', 'taxChangeReplaced', { name: from.name, next: await nameOf(now) })
  }
  const later = taxes.find(
    (tax) =>
      tax.id !== from.id && tax.successorId === from.id && (dayOf(tax.successorFrom) ?? '') > effectiveFrom,
  )
  if (later)
    return invalid('fromTaxId', 'taxChangeEarlier', {
      name: later.name,
      next: from.name,
      date: dayOf(later.successorFrom),
    })

  // Products carry the tax by name or through an earlier change; the one being replaced is not read.
  const before = heldTaxes(
    taxes.map((tax) => (tax.id === from.id ? { ...tax, successorId: null, successorFrom: null } : tax)),
  )
  const carried: Carried[] = []
  for (const row of await carriedTaxes(ctx))
    if ((await followTax(before, row.taxId, dayBefore)) === String(from.id)) carried.push(row)

  const ends = dayOf(from.validTo)
  const gap = ends !== null && shiftDay(ends, 1) < effectiveFrom
  return {
    ok: true as const,
    fromTaxId: String(from.id),
    fromName: String(from.name),
    toTaxId: String(to.id),
    toName: String(to.name),
    effectiveFrom,
    expectedRevision: settingRevision(from),
    productCount: productsOf(carried),
    products: carried.slice(0, NAMED_PRODUCTS).map(({ templateId, name, buyer }) => ({
      templateId,
      name,
      buyer,
    })),
    // Days no tax covers: the old one has ended and the new one has not started.
    gapFrom: gap ? shiftDay(ends!, 1) : null,
    gapTo: gap ? dayBefore : null,
    // A change this one takes the place of.
    replacesTaxId: from.successorId ? String(from.successorId) : null,
    replacesName: from.successorId ? await nameOf(String(from.successorId)) : null,
    replacesFrom: dayOf(from.successorFrom),
    held: from,
  }
}

export async function previewTaxChangeHandler(ctx: Ctx, args: Row) {
  const plan = await planTaxChange(ctx, args)
  if (!plan.ok) return plan
  const { held: _held, ...preview } = plan as Extract<typeof plan, { ok: true }>
  return preview
}

export async function applyTaxChangeHandler(ctx: Ctx, args: Row) {
  const planned = await planTaxChange(ctx, args)
  if (!planned.ok) return planned
  const plan = planned as Extract<typeof planned, { ok: true }>
  const { held } = plan
  const same = held.successorId === plan.toTaxId && dayOf(held.successorFrom) === plan.effectiveFrom
  // Products may have been added or changed since the preview; the accountant confirms a number.
  if (!same && Number(args.expectedProducts) !== plan.productCount)
    return invalid('expectedProducts', 'taxChangeProductsMoved', { count: plan.productCount })
  if (!same) {
    const refused = await saveHeldSetting(ctx, {
      model: 'account.Tax',
      held,
      values: { successorId: plan.toTaxId, successorFrom: plan.effectiveFrom },
      expected: args.expectedRevision,
      subject: 'tax',
    })
    if (refused) return refused
  }
  return { ok: true, productCount: plan.productCount }
}

export async function revokeTaxChangeHandler(ctx: Ctx, args: Row) {
  const held = (await ctx.db.select('account.Tax', { id: args.taxId }))[0]
  if (!held) return invalid('taxId', 'taxMissing')
  if (!held.successorId) return { ok: true }
  // From its day on, documents have been written with it: that is corrected by another change.
  if ((dayOf(held.successorFrom) ?? '') <= (await companyCivilDate(ctx)))
    return invalid('taxId', 'taxChangeStarted', { date: dayOf(held.successorFrom) })
  return (
    (await saveHeldSetting(ctx, {
      model: 'account.Tax',
      held,
      values: { successorId: null, successorFrom: null },
      expected: args.expectedRevision,
      subject: 'tax',
    })) ?? { ok: true }
  )
}

/**
 * Products whose tax ends by a day with nothing chosen to follow it, before posting refuses them;
 * and products on sale that carry no sales tax, whose invoices would show none. `outside` are the
 * products someone declared exempt or outside the tax return: having none is right for them.
 */
export async function readProductTaxGaps(
  ctx: Ctx,
  args: { until?: unknown; today?: string; outside?: ReadonlySet<string> } = {},
) {
  const today = args.today ?? (await companyCivilDate(ctx))
  const until = args.until ? String(args.until).slice(0, 10) : shiftDay(today, TAX_ENDING_DAYS)
  const taxes = await ctx.db.select('account.Tax')
  const read = heldTaxes(taxes)
  const names = new Map(taxes.map((tax) => [String(tax.id), String(tax.name)]))
  const ends = new Map<string, string | null>()
  const products: Array<Carried & { taxName: string; lastDay: string }> = []
  for (const row of await carriedTaxes(ctx)) {
    if (!ends.has(row.taxId)) ends.set(row.taxId, await lastTaxedDay(read, row.taxId, today))
    const lastDay = ends.get(row.taxId)
    if (lastDay == null || lastDay > until) continue
    // The tax that runs out is the one standing on the last day, not always the one the product names.
    const taxId = await followTax(read, row.taxId, lastDay < today ? today : lastDay)
    products.push({ ...row, taxId, taxName: names.get(taxId) ?? taxId, lastDay })
  }
  products.sort((a, b) => a.lastDay.localeCompare(b.lastDay))
  const groups = [...new Set(products.map((row) => row.taxId))].map((taxId) => {
    const rows = products.filter((row) => row.taxId === taxId)
    return { taxId, taxName: rows[0]!.taxName, lastDay: rows[0]!.lastDay, productCount: productsOf(rows) }
  })
  const taxed = new Set(
    (await ctx.db.select('account.ProductTax'))
      .filter((row) => row.taxId)
      .map((row) => String(row.templateId)),
  )
  const untaxed = (await ctx.db.select('product.Template', { active: true, saleOk: true }))
    .filter((row) => !taxed.has(String(row.id)) && !args.outside?.has(String(row.id)))
    .map((row) => ({ templateId: String(row.id), name: String(row.name) }))
    .sort((a, b) => a.name.localeCompare(b.name, 'vi') || a.templateId.localeCompare(b.templateId))
  return {
    today,
    until,
    untaxedCount: untaxed.length,
    untaxed: untaxed.slice(0, NAMED_PRODUCTS),
    productCount: productsOf(products),
    expiredCount: productsOf(products.filter((row) => row.lastDay < today)),
    taxes: groups,
    products: products.slice(0, NAMED_PRODUCTS),
  }
}

export const listProductTaxEndingsHandler = (ctx: Ctx, args: Row) =>
  readProductTaxGaps(ctx, { until: args.until })

const PLAN_EFFECTS = [
  'read:account.Tax',
  'read:account.ProductTax',
  'read:product.Template',
  'read:company.Company',
]
const PLAN_INPUT = { fromTaxId: 'id', toTaxId: 'id', effectiveFrom: 'date' }

export const taxChangesFunctions: Record<string, FnSpec> = {
  previewTaxChange: defineFn({
    input: PLAN_INPUT,
    effects: PLAN_EFFECTS,
    agent: true,
    handler: previewTaxChangeHandler,
  }),
  applyTaxChange: defineFn({
    // What the preview answered: the products it counted, and the version of the tax it read.
    input: { ...PLAN_INPUT, expectedProducts: 'int', expectedRevision: 'int' },
    output: { ok: 'bool', productCount: 'int?', errors: 'json?' },
    effects: [...PLAN_EFFECTS, 'write:account.Tax', 'write:account.AuditEvent'],
    idempotent: true,
    agent: true,
    handler: applyTaxChangeHandler,
  }),
  revokeTaxChange: defineFn({
    input: { taxId: 'id', expectedRevision: 'int' },
    output: { ok: 'bool', errors: 'json?' },
    effects: ['read:account.Tax', 'read:company.Company', 'write:account.Tax', 'write:account.AuditEvent'],
    idempotent: true,
    agent: true,
    handler: revokeTaxChangeHandler,
  }),
  listProductTaxEndings: defineFn({
    input: { until: 'date?' },
    effects: PLAN_EFFECTS,
    agent: true,
    handler: listProductTaxEndingsHandler,
  }),
}
