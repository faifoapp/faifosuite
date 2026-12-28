import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  callFn,
  compose,
  defineFn,
  defineModule,
  migrateOne,
  sqliteAdapter,
  tableNameFor,
} from '@faifoapp/ketjs'
import type { Adapter, Row } from '@faifoapp/ketjs'
import { postgresAdapter } from '@faifoapp/ketjs-postgres'
import { account, address, company, partner, product, uom } from 'faifosuite'
import { adminUrl, live } from './postgres-live.ts'

// Every table a reconciliation writes. A refused command leaves all of them as they were.
const WRITTEN = [
  'account.BankReconciliation',
  'account.BankTransaction',
  'account.Move',
  'account.MoveLine',
  'account.PartialReconcile',
  'account.Payment',
  'account.Journal',
  'account.AuditEvent',
]
const probe = defineModule({
  name: 'account_atomic_probe',
  depends: ['account'],
  functions: {
    rows: defineFn({
      input: { model: 'text' },
      effects: WRITTEN.map((model) => `read:${model}`),
      handler: (ctx, args) => ctx.db.select(String(args.model)),
    }),
    // What a match refused halfway left behind before every stage shared one transaction.
    leave: defineFn({
      input: { id: 'id', transactionId: 'id', allocations: 'json' },
      effects: ['write:account.BankReconciliation'],
      handler: async (ctx, args) => {
        await ctx.db.insert('account.BankReconciliation', {
          ...args,
          state: 'approved',
          accountingDate: '2026-08-18',
          writeOffAmount: '0',
          moveId: `${String(args.id)}:move`,
          before: [],
          createdAt: '2026-08-18T00:00:00.000Z',
        })
        return { ok: true }
      },
    }),
  },
})
const manifest = compose([address, partner, company, uom, product, account, probe], {
  headless: true,
  companies: true,
})
const scope = { company: 'acme', branches: null }
const call = (adapter: Adapter, name: string, args: Record<string, unknown> = {}) =>
  callFn(name, args, { adapter, manifest, scope, actor: 'accountant' }).then((result) => result.value as Row)
const done = async (adapter: Adapter, name: string, args: Record<string, unknown>) => {
  const result = await call(adapter, name, args)
  assert.equal(result.ok, true, `${name}: ${JSON.stringify(result.errors)}`)
  return result
}
const codeOf = (result: Row) => String((result.errors as Row[] | undefined)?.[0]?.code)
const rows = async (adapter: Adapter, model: string) =>
  ((await call(adapter, 'account_atomic_probe.rows', { model })) as unknown as Row[]).sort((a, b) =>
    String(a.id).localeCompare(String(b.id)),
  )
const books = async (adapter: Adapter) => {
  const held: Record<string, Row[]> = {}
  for (const model of WRITTEN) held[model] = await rows(adapter, model)
  return held
}
const rowOf = async (adapter: Adapter, model: string, id: string) =>
  (await rows(adapter, model)).find((row) => row.id === id)

/** Two open invoices of 100 and one bank line of 100 that either of them settles. */
async function seed(adapter: Adapter) {
  await migrateOne(adapter, manifest)
  await done(adapter, 'partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await done(adapter, 'partner.savePartner', { id: 'customer', kind: 'company', name: 'Customer' })
  await done(adapter, 'company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'USD' })
  for (const [id, code, name, accountType] of [
    ['receivable', 'AR', 'Receivable', 'asset_receivable'],
    ['bank', 'BANK', 'Bank', 'asset_cash'],
    ['clearing', 'CLEAR', 'Clearing', 'asset_current'],
    ['suspense', 'SUSP', 'Suspense', 'asset_current'],
    ['revenue', 'REV', 'Revenue', 'income'],
  ])
    await done(adapter, 'account.saveAccount', { id, code, name, accountType })
  await done(adapter, 'account.saveJournal', { id: 'sales', name: 'Sales', code: 'SAL', type: 'sale' })
  await done(adapter, 'account.saveJournal', {
    id: 'bank-journal',
    name: 'Bank',
    code: 'BNK',
    type: 'bank',
    defaultAccountId: 'bank',
  })
  await done(adapter, 'account.saveBankAccount', {
    id: 'primary-bank',
    name: 'Primary bank',
    journalId: 'bank-journal',
    liquidityAccountId: 'bank',
    clearingAccountId: 'clearing',
    suspenseAccountId: 'suspense',
    currency: 'USD',
  })
  await done(adapter, 'account.saveBankImportProfile', {
    id: 'generic-csv',
    name: 'Generic CSV',
    format: 'csv',
    balancePolicy: 'block',
    mapping: { bookingDate: 'date', amount: 'amount', externalId: 'externalId', providerState: 'state' },
  })
  for (const id of ['INV-1', 'INV-2']) {
    await done(adapter, 'account.createInvoice', {
      id,
      journalId: 'sales',
      moveType: 'out_invoice',
      partnerId: 'customer',
      invoiceDate: '2026-08-15T00:00:00.000Z',
      description: 'Subscription',
      quantity: '1',
      priceUnit: '100.00',
      lineAccountId: 'revenue',
      counterpartAccountId: 'receivable',
    })
    await done(adapter, 'account.postMove', { id })
  }
  await done(adapter, 'account.importBankStatement', {
    id: 'statement-1',
    bankAccountId: 'primary-bank',
    profileId: 'generic-csv',
    rows: [{ date: '2026-08-18', amount: '100.00', externalId: 'bank-1', state: 'posted' }],
    openingBalance: '0.00',
    closingBalance: '100.00',
    sourceChecksum: 'source-1',
  })
  return String((await rows(adapter, 'account.BankTransaction'))[0]!.id)
}

const settle = (transactionId: string, id: string, invoice: string, more: Record<string, unknown> = {}) => ({
  id,
  transactionId,
  allocations: [{ moveLineId: `${invoice}:counterpart`, amount: '100.00' }],
  ...more,
})
const undo = (id: string, more: Record<string, unknown> = {}) => ({
  id,
  reversalId: `${id}:reversal`,
  accountingDate: '2026-09-01',
  reason: 'Wrong customer',
  ...more,
})
const lock = async (adapter: Adapter, through: string | null) =>
  done(adapter, 'account.changePeriodLock', {
    id: `lock:${String(through)}`,
    scope: 'all',
    through,
    reason: 'Close',
    expectedRevision: Number((await call(adapter, 'account.getPeriodPolicy')).revision),
  })

type Case = (first: Adapter, second: Adapter, transactionId: string) => Promise<void>

/** One case on SQLite and, where a server is reachable, on PostgreSQL through two connections. */
const onBoth = (name: string, body: Case) => {
  test(`account reconciliation: ${name}`, async () => {
    const adapter = sqliteAdapter()
    await adapter.open()
    try {
      await body(adapter, adapter, await seed(adapter))
    } finally {
      await adapter.close()
    }
  })
  test(`account reconciliation PostgreSQL: ${name}`, live, async () => {
    const database = `ket_reconcile_${process.pid}_${Date.now()}`
    const url = new URL(adminUrl)
    url.pathname = `/${database}`
    const admin = postgresAdapter(adminUrl.toString(), { max: 1 })
    const first = postgresAdapter(url.toString(), { max: 3 })
    const second = postgresAdapter(url.toString(), { max: 3 })
    await admin.open()
    try {
      await admin.exec(`CREATE DATABASE "${database}"`)
      await Promise.all([first.open(), second.open()])
      await body(first, second, await seed(first))
    } finally {
      await Promise.allSettled([first.close(), second.close()])
      await admin.exec(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`).catch(() => {})
      await admin.close()
    }
  })
}

onBoth('a locked period refuses the whole match, and another document then posts', async (db, _, line) => {
  await lock(db, '2026-08-31')
  const before = await books(db)
  const refused = await call(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  assert.equal(refused.ok, false)
  assert.deepEqual(await books(db), before)

  // The dialog keeps its command id while the person picks another document.
  await lock(db, null)
  const posted = await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-2'))
  assert.equal(posted.duplicate, false)
  const move = await call(db, 'account.getMove', { id: posted.moveId })
  assert.equal(move.state, 'posted')
  assert.equal((move.lines as Row[]).length, 2)
  assert.equal((await rowOf(db, 'account.Move', 'INV-1'))?.paymentState, 'not_paid')
  assert.equal((await rowOf(db, 'account.Move', 'INV-2'))?.paymentState, 'paid')
  const held = (await rowOf(db, 'account.BankReconciliation', 'manual:1'))!
  assert.deepEqual(held.allocations, [{ moveLineId: 'INV-2:counterpart', amount: '100.00' }])
})

onBoth('a refusal after the first lines were written leaves nothing', async (db, _, line) => {
  const before = await books(db)
  const refused = await call(db, 'account.postBankReconciliation', {
    id: 'manual:1',
    transactionId: line,
    allocations: [{ moveLineId: 'INV-1:counterpart', amount: '90.00' }],
    writeOffAccountId: 'no-such-account',
    writeOffAmount: '10.00',
  })
  assert.equal(refused.ok, false)
  assert.deepEqual(await books(db), before)
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
})

onBoth('sending a posted match again creates no second entry', async (db, _, line) => {
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  const before = await books(db)
  const again = await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  assert.equal(again.duplicate, true)
  assert.deepEqual(await books(db), before)
  const other = await call(db, 'account.postBankReconciliation', settle(line, 'manual:2', 'INV-2'))
  assert.equal(codeOf(other), 'account.error.bankTransactionReconciled')
  assert.deepEqual(await books(db), before)
})

onBoth('a refused undo leaves the match posted and whole', async (db, _, line) => {
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  await lock(db, '2026-08-31')
  const before = await books(db)
  const refused = await call(
    db,
    'account.undoBankReconciliation',
    undo('manual:1', { accountingDate: '2026-08-20' }),
  )
  assert.equal(refused.ok, false)
  assert.deepEqual(await books(db), before)
  await done(db, 'account.undoBankReconciliation', undo('manual:1'))
})

onBoth('an undone line matches the same document again and keeps its history', async (db, _, line) => {
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  await done(db, 'account.undoBankReconciliation', undo('manual:1'))
  assert.equal((await rowOf(db, 'account.Move', 'INV-1'))?.paymentState, 'not_paid')
  assert.equal((await rowOf(db, 'account.BankTransaction', line))?.reconcileState, 'unmatched')

  // The first command is history now: sent again it neither posts nor pretends it is in force.
  const undone = await books(db)
  const stale = await call(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  assert.equal(codeOf(stale), 'account.error.bankReconciliationReversed')
  assert.deepEqual(await books(db), undone)

  await done(db, 'account.postBankReconciliation', settle(line, 'manual:2', 'INV-1'))
  assert.equal((await rowOf(db, 'account.Move', 'INV-1'))?.paymentState, 'paid')
  const kept = await rows(db, 'account.BankReconciliation')
  assert.deepEqual(
    kept.map((row) => [row.id, row.state, row.reversalReason]),
    [
      ['manual:1', 'reversed', 'Wrong customer'],
      ['manual:2', 'posted', null],
    ],
  )
  assert.equal((await rowOf(db, 'account.PartialReconcile', 'manual:1:partial:1'))?.state, 'reversed')
  assert.equal((await rowOf(db, 'account.PartialReconcile', 'manual:2:partial:1'))?.state, 'active')

  // Undoing the second match leaves the first one's history alone.
  await done(db, 'account.undoBankReconciliation', undo('manual:2'))
  const again = await call(db, 'account.undoBankReconciliation', undo('manual:2'))
  assert.equal(again.duplicate, true)
  assert.equal((await rowOf(db, 'account.MoveLine', 'INV-1:counterpart'))?.amountResidual, '100.00')
})

onBoth('two people matching one line at once settle it once', async (first, second, line) => {
  const results = await Promise.all([
    call(first, 'account.postBankReconciliation', settle(line, 'manual:a', 'INV-1')),
    call(second, 'account.postBankReconciliation', settle(line, 'manual:b', 'INV-2')),
  ])
  assert.deepEqual(results.map((result) => result.ok === true).sort(), [false, true])
  const kept = await rows(first, 'account.BankReconciliation')
  assert.deepEqual(
    kept.map((row) => row.state),
    ['posted'],
  )
  const moves = (await rows(first, 'account.Move')).filter((row) => String(row.id).startsWith('manual:'))
  assert.deepEqual(
    moves.map((row) => [row.id, row.state]),
    [[`${String(kept[0]!.id)}:move`, 'posted']],
  )
})

onBoth('one command sent twice at once posts one entry and answers both', async (first, second, line) => {
  const results = await Promise.all(
    [first, second].map((db) =>
      call(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1')),
    ),
  )
  assert.deepEqual(
    results.map((result) => [result.ok, result.duplicate]).sort((a, b) => Number(a[1]) - Number(b[1])),
    [
      [true, false],
      [true, true],
    ],
  )
  assert.equal((await rows(first, 'account.PartialReconcile')).length, 1)
})

onBoth('two undos at once give the money back once', async (first, second, line) => {
  await done(first, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  const results = await Promise.all([
    call(first, 'account.undoBankReconciliation', undo('manual:1')),
    call(second, 'account.undoBankReconciliation', undo('manual:1', { reversalId: 'manual:1:other' })),
  ])
  assert.equal(results.filter((result) => result.ok === true && result.duplicate === false).length, 1)
  assert.equal((await rowOf(first, 'account.MoveLine', 'INV-1:counterpart'))?.amountResidual, '100.00')
  assert.equal(
    (await rows(first, 'account.Move')).filter((row) => row.reversalOfId === 'manual:1:move').length,
    1,
  )
})

/** The entry and the row an older version left: the entry a draft, or posted but never reconciled. */
const leftover = async (db: Adapter, transactionId: string, post: boolean) => {
  const allocations = [{ moveLineId: 'INV-1:counterpart', amount: '100.00' }]
  await done(db, 'account_atomic_probe.leave', { id: 'manual:1', transactionId, allocations })
  await done(db, 'account.createMove', {
    id: 'manual:1:move',
    journalId: 'bank-journal',
    moveType: 'entry',
    accountingDate: '2026-08-18',
  })
  for (const [suffix, accountId, side] of [
    ['liquidity', 'bank', 'debit'],
    ['allocation:1', 'receivable', 'credit'],
  ])
    await done(db, 'account.addMoveLine', {
      id: `manual:1:move:${suffix}`,
      moveId: 'manual:1:move',
      name: 'Left',
      accountId,
      partnerId: 'customer',
      [side!]: '100.00',
    })
  if (post) await done(db, 'account.postMove', { id: 'manual:1:move' })
}

onBoth('a draft an older refusal left behind no longer blocks its line', async (db, _, line) => {
  await leftover(db, line, false)
  // The dialog still sends the id of the refused command, now for another document.
  const posted = await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-2'))
  assert.equal((await rowOf(db, 'account.Move', 'manual:1:move'))?.state, 'cancel')
  assert.equal((await rowOf(db, 'account.Move', String(posted.moveId)))?.state, 'posted')
  assert.equal((await rowOf(db, 'account.Move', 'INV-2'))?.paymentState, 'paid')
  await done(db, 'account.undoBankReconciliation', undo('manual:1'))
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:2', 'INV-1'))
})

onBoth('an entry an older failure posted has to be undone before its line matches', async (db, _, line) => {
  await leftover(db, line, true)
  const before = await books(db)
  for (const id of ['manual:1', 'manual:2'])
    assert.equal(
      codeOf(await call(db, 'account.postBankReconciliation', settle(line, id, 'INV-2'))),
      'account.error.bankReconciliationUnfinished',
    )
  assert.deepEqual(await books(db), before)
  await done(db, 'account.undoBankReconciliation', undo('manual:1'))
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:2', 'INV-2'))
  assert.equal((await rowOf(db, 'account.Move', 'INV-1'))?.paymentState, 'not_paid')
})

/** Put one stored line back to how an older version, stopped between two writes, left it. */
const leaveLine = (db: Adapter, line: string, state: string, moveId: string | null) =>
  db.exec(
    `UPDATE "${tableNameFor('account.BankTransaction')}" SET "reconcileState" = '${state}', "moveId" = ${moveId ? `'${moveId}'` : 'NULL'} WHERE "id" = '${line}'`,
  )
const lineState = async (db: Adapter, line: string) =>
  (await rowOf(db, 'account.BankTransaction', line))?.reconcileState

onBoth('a match an older version stopped short of its line pays one invoice only', async (db, _, line) => {
  const posted = await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  await leaveLine(db, line, 'unmatched', null)
  const second = await call(db, 'account.postBankReconciliation', settle(line, 'manual:2', 'INV-2'))
  assert.equal(codeOf(second), 'account.error.bankTransactionReconciled')
  assert.equal((await rowOf(db, 'account.Move', 'INV-2'))?.paymentState, 'not_paid')
  assert.equal((await rows(db, 'account.PartialReconcile')).length, 1)
  // The line says what the ledger holds again, so it leaves the queue.
  const settled = (await rowOf(db, 'account.BankTransaction', line))!
  assert.deepEqual([settled.reconcileState, settled.moveId], ['reconciled', posted.moveId])

  // The interrupted command itself, sent again, finishes the same way.
  await leaveLine(db, line, 'unmatched', null)
  const again = await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  assert.equal(again.duplicate, true)
  assert.equal(await lineState(db, line), 'reconciled')
  await done(db, 'account.undoBankReconciliation', undo('manual:1'))
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:2', 'INV-2'))
})

onBoth('an undo an older version stopped short of its line gives the line back', async (db, _, line) => {
  const posted = await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  await done(db, 'account.undoBankReconciliation', undo('manual:1'))
  await leaveLine(db, line, 'reconciled', String(posted.moveId))
  const again = await done(db, 'account.undoBankReconciliation', undo('manual:1'))
  assert.equal(again.duplicate, true)
  assert.equal(await lineState(db, line), 'unmatched')

  await leaveLine(db, line, 'reconciled', String(posted.moveId))
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:2', 'INV-2'))
  assert.equal((await rowOf(db, 'account.Move', 'INV-2'))?.paymentState, 'paid')
})

onBoth('a line an older version left behind reads right before any command', async (db, _, line) => {
  const read = async () => {
    const listed = (await call(db, 'account.listBankTransactions', {})) as unknown as Row[]
    const waiting = (await call(db, 'account.listBankTransactions', {
      providerState: 'posted',
      reconcileState: 'unmatched',
    })) as unknown as Row[]
    const { period } = await done(db, 'account.refreshClosePeriod', { id: 'close:2026-08' })
    const step = ((period as Row).steps as Row[]).find((row) => row.code === 'bank_reconciled')!
    return [listed[0]!.reconcileState, listed[0]!.moveId ?? null, waiting.length, step.state]
  }
  await done(db, 'account.createClosePeriod', {
    id: 'close:2026-08',
    periodKey: '2026-08',
    dateFrom: '2026-08-01',
    dateTo: '2026-08-31',
  })
  assert.deepEqual(await read(), ['unmatched', null, 1, 'blocked'])
  const posted = await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  const settled = ['reconciled', posted.moveId, 0, 'complete']
  assert.deepEqual(await read(), settled)
  // Stopped after the match was posted: the money is spent, so the line does not wait.
  await leaveLine(db, line, 'unmatched', null)
  assert.deepEqual(await read(), settled)

  await done(db, 'account.undoBankReconciliation', undo('manual:1'))
  // Stopped after the match was undone: the line waits and holds the close.
  await leaveLine(db, line, 'reconciled', String(posted.moveId))
  assert.deepEqual(await read(), ['unmatched', null, 1, 'blocked'])
  assert.equal(await lineState(db, line), 'reconciled', 'reading writes nothing')
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:2', 'INV-2'))
  assert.equal((await read())[3], 'complete')
})

onBoth('one command id with other content is refused, not answered as done', async (db, _, line) => {
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  const before = await books(db)
  for (const other of [
    settle(line, 'manual:1', 'INV-2'),
    settle(line, 'manual:1', 'INV-1', { accountingDate: '2026-08-19' }),
    settle(line, 'manual:1', 'INV-1', { writeOffAccountId: 'revenue' }),
    {
      ...settle(line, 'manual:1', 'INV-1'),
      allocations: [{ moveLineId: 'INV-1:counterpart', amount: '90' }],
    },
    { id: 'manual:1', transactionId: line, allocations: [], directAccountId: 'revenue' },
  ])
    assert.equal(
      codeOf(await call(db, 'account.postBankReconciliation', other)),
      'account.error.bankReconciliationReused',
    )
  // The same content written another way is still the same command.
  for (const same of [
    settle(line, 'manual:1', 'INV-1', { accountingDate: '2026-08-18' }),
    {
      ...settle(line, 'manual:1', 'INV-1'),
      allocations: [{ moveLineId: 'INV-1:counterpart', amount: '100' }],
    },
  ])
    assert.equal((await done(db, 'account.postBankReconciliation', same)).duplicate, true)
  assert.deepEqual(await books(db), before)
})

onBoth('a direct match and one with a difference answer their own command again', async (db, _, line) => {
  const direct = { id: 'manual:1', transactionId: line, allocations: [], directAccountId: 'revenue' }
  await done(db, 'account.postBankReconciliation', direct)
  assert.equal((await done(db, 'account.postBankReconciliation', direct)).duplicate, true)
  await done(db, 'account.undoBankReconciliation', undo('manual:1'))
  const difference = {
    id: 'manual:2',
    transactionId: line,
    allocations: [{ moveLineId: 'INV-1:counterpart', amount: '90.00' }],
    writeOffAccountId: 'revenue',
    writeOffAmount: '10.00',
  }
  await done(db, 'account.postBankReconciliation', difference)
  assert.equal((await done(db, 'account.postBankReconciliation', difference)).duplicate, true)
})

onBoth(
  'one id sent at once for two documents settles one and refuses the other',
  async (first, second, line) => {
    const results = await Promise.all([
      call(first, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1')),
      call(second, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-2')),
    ])
    assert.deepEqual(results.map((result) => result.ok === true).sort(), [false, true])
    const refused = results.find((result) => result.ok !== true)!
    assert.equal(codeOf(refused), 'account.error.bankReconciliationReused')
    assert.equal((await rows(first, 'account.PartialReconcile')).length, 1)
  },
)

onBoth('a line an older collection undo released waits in the queue and matches', async (db, _, line) => {
  await leaveLine(db, line, 'unreconciled', null)
  const queue = async () =>
    (await call(db, 'account.listBankTransactions', {
      providerState: 'posted',
      reconcileState: 'unmatched',
    })) as unknown as Row[]
  assert.deepEqual(
    (await queue()).map((row) => [row.id, row.reconcileState]),
    [[line, 'unmatched']],
  )
  await done(db, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
  assert.deepEqual(await queue(), [])
})

// A fault inside the store is not a refusal: it throws, and it must leave as little.
for (const [stage, table, event, when] of [
  ['the entry is posted', 'account.PartialReconcile', 'INSERT', "NEW.id LIKE '%:partial:1'"],
  ['the document is settled', 'account.BankReconciliation', 'INSERT', "NEW.state = 'posted'"],
] as const)
  test(`account reconciliation: a storage fault once ${stage} rolls the match back`, async () => {
    const adapter = sqliteAdapter()
    await adapter.open()
    try {
      const line = await seed(adapter)
      const before = await books(adapter)
      await adapter.exec(
        `CREATE TRIGGER fault BEFORE ${event} ON "${tableNameFor(table)}" WHEN ${when} BEGIN SELECT RAISE(ABORT, 'disk fault'); END`,
      )
      const outcome = await call(
        adapter,
        'account.postBankReconciliation',
        settle(line, 'manual:1', 'INV-1'),
      ).catch(() => ({ ok: false }))
      assert.notEqual(outcome.ok, true)
      assert.deepEqual(await books(adapter), before)
      await adapter.exec('DROP TRIGGER fault')
      await done(adapter, 'account.postBankReconciliation', settle(line, 'manual:1', 'INV-1'))
      const posted = await books(adapter)
      await adapter.exec(
        `CREATE TRIGGER fault BEFORE UPDATE ON "${tableNameFor('account.BankTransaction')}" WHEN NEW."reconcileState" = 'unmatched' BEGIN SELECT RAISE(ABORT, 'disk fault'); END`,
      )
      const undone = await call(adapter, 'account.undoBankReconciliation', undo('manual:1')).catch(() => ({
        ok: false,
      }))
      assert.notEqual(undone.ok, true)
      assert.deepEqual(await books(adapter), posted)
    } finally {
      await adapter.close()
    }
  })
