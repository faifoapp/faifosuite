// The read a draft began on.
//
// A record on screen is read again behind the form, and what nobody edited follows the new read. What
// was typed was typed over the earlier one, so it is sent with that one's version: were it sent with the
// new version, the server would take it for an edit of what the other person saved, and replace it.

/** A field that says which state of a record was read, not what the record holds. */
const STAMP = /(?:version|revision|revisionid|snapshotid|hash|fingerprint)$/iu

type Plain = Record<string, unknown>
const isPlain = (value: unknown): value is Plain =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const isStamp = (value: unknown): boolean => typeof value === 'string' || typeof value === 'number'

const walk = (latest: unknown, base: unknown): unknown => {
  if (latest === base) return latest
  if (Array.isArray(latest) && Array.isArray(base)) {
    // Rows are the same row by id: the other person may have added or moved some.
    const before = new Map(base.filter(isPlain).map((row) => [row.id, row]))
    const rows = latest.map((row) =>
      isPlain(row) && row.id != null && before.has(row.id) ? walk(row, before.get(row.id)) : row,
    )
    return rows.some((row, index) => row !== latest[index]) ? rows : latest
  }
  if (!isPlain(latest) || !isPlain(base)) return latest
  let result = latest
  for (const key of Object.keys(latest)) {
    if (!(key in base)) continue
    const value =
      STAMP.test(key) && isStamp(latest[key]) && isStamp(base[key]) ? base[key] : walk(latest[key], base[key])
    if (value === latest[key]) continue
    if (result === latest) result = { ...latest }
    result[key] = value
  }
  return result
}

const answered = new WeakMap<object, { base: unknown; data: unknown }>()

/** The record as read last, under the versions of the read its draft began on. */
export const recordDataSince = <Data>(latest: Data, base: unknown): Data => {
  if (base === undefined || typeof latest !== 'object' || latest === null) return latest
  // Every render asks, and a view compares what it was given by identity.
  const held = answered.get(latest)
  if (held?.base === base) return held.data as Data
  const data = walk(latest, base)
  answered.set(latest, { base, data })
  return data as Data
}

/**
 * The read a dialog's draft is an edit of. Text it took over from the record's own form was typed there
 * first, so it goes with the read that form began on, however late the dialog opened.
 */
export const recordDialogBase = (
  dialog: { base?: unknown },
  record: { base?: unknown },
  carried: boolean,
): unknown => (carried ? (record.base ?? dialog.base) : dialog.base)

const MOVED = /version|revision|stale|conflict|(?<!un)changed|concurren|hash|fingerprint|outdated/iu

/** Whether a refusal says the record changed since it was read. */
export const recordRefusedAsMoved = (issue: { field: string | null; code: string }): boolean =>
  !/idempoten/iu.test(issue.code) && (MOVED.test(issue.code) || MOVED.test(issue.field ?? ''))
