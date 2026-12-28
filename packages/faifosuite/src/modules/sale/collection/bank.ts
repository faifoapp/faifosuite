import type { Ctx, Row } from '@faifoapp/ketjs'
import { bankLineAsMatched } from '../../account/bank-line.ts'
import { ours } from '../shared/scope.ts'
import { refuseCollection } from './ledger.ts'

/** The match in force on a statement line. Undone ones stay in the table as history. */
export async function collectionBankMatch(ctx: Ctx, transactionId: unknown): Promise<Row | undefined> {
  return (await ours(ctx, 'account.BankReconciliation', { transactionId })).find(
    (row) => row.state !== 'reversed',
  )
}

/** A statement line as its matches leave it; an older undo may have left the stored one shut. */
export async function collectionBankLine(ctx: Ctx, transactionId: unknown): Promise<Row | undefined> {
  const line = (await ours(ctx, 'account.BankTransaction', { id: transactionId }))[0]
  return line && bankLineAsMatched(line, await ours(ctx, 'account.BankReconciliation', { transactionId }))
}

/**
 * Take a statement line for a collection before its entry posts. Accounting matches the same lines
 * without the collections gate, so the line is claimed by the revision that was read: whoever comes
 * second is refused. Both sides claim the line first and post after, so neither waits on the other.
 */
export async function claimCollectionBankLine(ctx: Ctx, transaction: Row): Promise<void> {
  const claimed = await ctx.db.compareAndSet(
    'account.BankTransaction',
    { id: transaction.id },
    // Every writer moves the revision on; the state read here may differ from the stored one.
    { revision: transaction.revision },
    {
      reconcileState: 'reconciled',
      revision: Number(transaction.revision) + 1,
      updatedAt: new Date().toISOString(),
    },
  )
  if ((!('dryRun' in claimed) && !claimed.matched) || (await collectionBankMatch(ctx, transaction.id)))
    refuseCollection('transactionId', 'settled')
}

/** Record the match of a line this transaction claimed. */
export async function saveCollectionBankReconciliation(ctx: Ctx, row: Row) {
  // An undone match keeps its id; the same command cannot stand for a second one.
  if ((await ours(ctx, 'account.BankReconciliation', { id: row.id }))[0]) refuseCollection('id', 'reused')
  await ctx.db.insert('account.BankReconciliation', row)
  await ctx.db.update('account.BankTransaction', { id: row.transactionId }, { moveId: row.moveId })
}

export async function releaseCollectionBankReconciliation(ctx: Ctx, moveId: unknown, reason: string) {
  const matches = await ours(ctx, 'account.BankReconciliation', { moveId, state: 'posted' })
  for (const match of matches) {
    await ctx.db.update(
      'account.BankReconciliation',
      { id: match.id },
      {
        state: 'reversed',
        reversedAt: new Date().toISOString(),
        reversedBy: ctx.actor ?? null,
        reversalReason: reason,
      },
    )
    const transaction = (await ours(ctx, 'account.BankTransaction', { id: match.transactionId }))[0]!
    await ctx.db.update(
      'account.BankTransaction',
      { id: transaction.id },
      {
        moveId: null,
        reconcileState: 'unmatched',
        revision: Number(transaction.revision) + 1,
        updatedAt: new Date().toISOString(),
      },
    )
  }
}
