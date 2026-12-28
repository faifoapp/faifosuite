import { defineFn, eq, from } from '@faifoapp/ketjs'
import type { Ctx, FnSpec, Row } from '@faifoapp/ketjs'
import { issue, invalid, changeIssues } from './helpers.ts'

/** The id is taken by a row this company cannot see: the caller holds the terms of another company. */
const elsewhere = () => invalid([issue('id', 'partner.error.termsElsewhere')])

/** A unique key refused the row, on either database. */
const duplicate = (error: unknown): boolean => {
  for (let cause = error as { code?: unknown; message?: unknown; cause?: unknown } | undefined; cause; ) {
    if (cause.code === '23505' || /UNIQUE constraint failed/i.test(String(cause.message ?? ''))) return true
    cause = cause.cause as typeof cause
  }
  return false
}

export async function saveTermsHandler(ctx: Ctx, a: Row) {
  const P = ctx.table('partner.Partner')
  if (!(await ctx.db.one(from(P).where(eq(P.id, a.partnerId)))))
    return invalid([issue('partnerId', 'partner.error.partnerMissing')])
  try {
    return await ctx.tx(async (tx) => {
      const T = tx.table('partner.CompanyTerms')
      const existing = await tx.db.one(from(T).where(eq(T.partnerId, a.partnerId)))
      const cs = tx
        .change('partner.CompanyTerms', a, existing)
        .cast(['id', 'partnerId', 'creditLimit', 'note'])
      if (!cs.valid) return invalid(changeIssues(cs.errors))
      if (existing) {
        await tx.db.commit(cs, { id: existing.id })
        return { ok: true, id: a.id }
      }
      const inserted = await tx.db.insertIfAbsent('partner.CompanyTerms', {
        id: a.id,
        partnerId: a.partnerId,
        ...(a.creditLimit === undefined ? {} : { creditLimit: a.creditLimit }),
        ...(a.note === undefined ? {} : { note: a.note }),
      })
      if ('dryRun' in inserted || inserted.inserted) return { ok: true, id: a.id }
      // Another request may have saved the first terms of this partner meanwhile; otherwise the id is taken.
      const held = await tx.db.one(from(T).where(eq(T.partnerId, a.partnerId)))
      if (!held) return elsewhere()
      await tx.db.update(
        'partner.CompanyTerms',
        { id: held.id },
        { creditLimit: a.creditLimit, note: a.note },
      )
      return { ok: true, id: held.id }
    })
  } catch (error) {
    if (duplicate(error)) return elsewhere()
    throw error
  }
}

export async function getTermsHandler(ctx: Ctx, a: Row) {
  const T = ctx.table('partner.CompanyTerms')
  return ctx.db.one(from(T).where(eq(T.partnerId, a.partnerId)))
}

export const termsFunctions: Record<string, FnSpec> = {
  saveTerms: defineFn({
    input: { id: 'id', partnerId: 'id', creditLimit: 'decimal?', note: 'text?' },
    output: { ok: 'bool', id: 'id?', errors: 'json?' },
    effects: ['read:partner.Partner', 'read:partner.CompanyTerms', 'write:partner.CompanyTerms'],
    idempotent: true,
    agent: true,
    handler: saveTermsHandler,
  }),
  getTerms: defineFn({
    input: { partnerId: 'id' },
    output: { id: 'id', partnerId: 'id', creditLimit: 'decimal?', note: 'text?' },
    effects: ['read:partner.CompanyTerms'],
    agent: true,
    handler: getTermsHandler,
  }),
}
