import type { Ctx, Row } from '@faifoapp/ketjs'
import { recordChange } from './audit.ts'
import { invalid } from './validation.ts'

const text = (value: unknown): string =>
  value && typeof value === 'object'
    ? Array.isArray(value)
      ? `[${value.map(text).join(',')}]`
      : `{${Object.entries(value)
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([key, held]) => `${JSON.stringify(key)}:${text(held)}`)
          .join(',')}}`
    : JSON.stringify(value ?? null)

/** The version of a setting; a row written before settings had one is at 0. */
export const settingRevision = (row: Row | undefined): number => Number(row?.revision ?? 0)

/** A setting as its readers get it: the version is always a number, so what was read can be sent back. */
export const versioned = <T extends Row>(row: T): T & { revision: number } => ({
  ...row,
  revision: settingRevision(row),
})

/**
 * Save an edit of a setting over the version its editor read.
 *
 * The version is asked of every caller: without it the later of two editors would put back,
 * unseen, whatever the earlier one changed. Only a save that changes nothing passes without a
 * matching one, so a command sent again after a lost answer, or a setup run twice, still succeeds.
 * Returns the refusal, or null once the setting holds `values`.
 */
export async function saveHeldSetting(
  ctx: Ctx,
  setting: { model: string; held: Row; values: Row; expected: unknown; subject?: string },
) {
  const { model, held, values, expected, subject } = setting
  const holds = (row: Row | undefined) =>
    !!row && Object.entries(values).every(([key, value]) => text(row[key]) === text(value))
  if (holds(held)) return null
  if (expected == null) return invalid('expectedRevision', 'versionRequired')
  const read = async () => (await ctx.db.select(model, { id: held.id }))[0]
  const saved =
    Number(expected) === settingRevision(held) &&
    (await ctx.tx(async (tx) => {
      const claim = await tx.db.compareAndSet(
        model,
        { id: held.id },
        { revision: held.revision ?? null },
        { ...values, revision: settingRevision(held) + 1 },
      )
      if (!('dryRun' in claim) && !claim.matched) return false
      if (subject) await recordChange(tx, subject, held.id, held, { ...held, ...values })
      return true
    }))
  return saved || holds(await read()) ? null : settingConflict()
}

/** The refusal of an older version; the key lets an open record show it in the reader's language. */
export const settingConflict = () => {
  const { errors, ...refusal } = invalid('expectedRevision', 'configurationConcurrent')
  return { ...refusal, errors: errors.map((issue) => ({ ...issue, messageKey: issue.code })) }
}
