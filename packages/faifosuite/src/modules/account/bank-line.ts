import type { Ctx, Row } from '@faifoapp/ketjs'

/** A line that an older collection undo released is stored as `unreconciled`; it reads as `unmatched`. */
export const bankLineState = (state: unknown): unknown => (state === 'unreconciled' ? 'unmatched' : state)

/**
 * A bank line as its matches leave it. An older version wrote a match, or its undo, and only then the
 * line. Stopped in between, the stored line contradicts what reached the ledger: a settled one still
 * waits in the queue, or an undone one stays shut. The matches decide, so every reader of the state or
 * the entry of a line goes through here. Read the line before its matches: a match committed in between
 * is then seen, never missed.
 */
export const bankLineAsMatched = (line: Row, matches: Row[]): Row => {
  const inForce = matches.find((match) => match.state === 'posted')
  if (inForce)
    return line.reconcileState === 'reconciled'
      ? line
      : { ...line, reconcileState: 'reconciled', moveId: inForce.moveId }
  if (
    line.reconcileState === 'reconciled' &&
    matches.length > 0 &&
    matches.every((match) => match.state === 'reversed')
  )
    return { ...line, reconcileState: 'unmatched', moveId: null }
  return { ...line, reconcileState: bankLineState(line.reconcileState) }
}

/** The lines, each read with the matches that name it. */
export const bankLinesAsMatched = (lines: Row[], matches: Row[]): Row[] => {
  const byLine = new Map<unknown, Row[]>()
  for (const match of matches) {
    const held = byLine.get(match.transactionId)
    if (held) held.push(match)
    else byLine.set(match.transactionId, [match])
  }
  return lines.map((line) => bankLineAsMatched(line, byLine.get(line.id) ?? []))
}

/** Bank lines in their true state, whatever an older version left stored. */
export const bankLines = async (ctx: Ctx, where: Row = {}): Promise<Row[]> => {
  const lines = await ctx.db.select('account.BankTransaction', where)
  return bankLinesAsMatched(lines, await ctx.db.select('account.BankReconciliation'))
}

/** The posted bank lines that wait for a match. */
export const waitingBankLines = async (ctx: Ctx): Promise<Row[]> =>
  (await bankLines(ctx, { providerState: 'posted' })).filter((row) => row.reconcileState === 'unmatched')
