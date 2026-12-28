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
import { referenceMatches } from '../packages/faifosuite/src/modules/account/cash-receivables.ts'
import { account, address, company, partner, product, uom } from 'faifosuite'

const wave2Probe = defineModule({
  name: 'account_wave2_probe',
  depends: ['account'],
  functions: {
    rows: defineFn({
      input: { model: 'text', id: 'id?' },
      effects: [
        'read:account.BankTransaction',
        'read:account.BankTransactionVersion',
        'read:account.PartialReconcile',
        'read:account.Move',
        'read:account.FollowUpMessage',
        'read:account.MatchRule',
        'read:account.MatchSuggestion',
      ],
      handler: (ctx, args) => ctx.db.select(String(args.model), args.id ? { id: args.id } : {}),
    }),
  },
})
const modules = [address, partner, company, uom, product, account, wave2Probe]
const manifest = compose(modules, { headless: true, companies: true })
const scope = { company: 'acme', branches: null }
const call = (name: string, args: Record<string, unknown>, adapter: Adapter) =>
  callFn(name, args, { adapter, manifest, scope }).then((result) => result.value as Row)

async function boot() {
  const adapter = sqliteAdapter()
  await adapter.open()
  await migrateOne(adapter, manifest)
  await call('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' }, adapter)
  await call('partner.savePartner', { id: 'customer', kind: 'company', name: 'Customer' }, adapter)
  await call('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'USD' }, adapter)
  for (const [id, code, name, accountType] of [
    ['receivable', 'AR', 'Receivable', 'asset_receivable'],
    ['payable', 'AP', 'Payable', 'liability_payable'],
    ['bank', 'BANK', 'Bank', 'asset_cash'],
    ['clearing', 'CLEAR', 'Clearing', 'asset_current'],
    ['suspense', 'SUSP', 'Suspense', 'asset_current'],
    ['revenue', 'REV', 'Revenue', 'income'],
    ['difference', 'DIFF', 'Difference', 'expense_other'],
  ])
    await call('account.saveAccount', { id, code, name, accountType }, adapter)
  await call('account.saveJournal', { id: 'sales', name: 'Sales', code: 'SAL', type: 'sale' }, adapter)
  await call(
    'account.saveJournal',
    { id: 'bank-journal', name: 'Bank', code: 'BNK', type: 'bank', defaultAccountId: 'bank' },
    adapter,
  )
  await call(
    'account.saveBankAccount',
    {
      id: 'primary-bank',
      name: 'Primary bank',
      journalId: 'bank-journal',
      liquidityAccountId: 'bank',
      clearingAccountId: 'clearing',
      suspenseAccountId: 'suspense',
      currency: 'USD',
    },
    adapter,
  )
  await call(
    'account.saveBankImportProfile',
    {
      id: 'generic-csv',
      name: 'Generic CSV',
      format: 'csv',
      balancePolicy: 'block',
      mapping: {
        bookingDate: 'date',
        amount: 'amount',
        reference: 'reference',
        externalId: 'externalId',
        providerState: 'state',
      },
    },
    adapter,
  )
  await call('account.saveMatchRule', { id: 'exact', name: 'Exact', minimumScore: 60 }, adapter)
  return adapter
}

test('account cash: statement import is controlled, idempotent, and preserves provider updates', async () => {
  const adapter = await boot()
  try {
    const rows = [
      { date: '2026-08-20', amount: '100.00', reference: 'INV-1', externalId: 'bank-1', state: 'pending' },
    ]
    const [first, retry] = await Promise.all(
      ['statement-1', 'statement-1-retry'].map((id) =>
        call(
          'account.importBankStatement',
          {
            id,
            bankAccountId: 'primary-bank',
            profileId: 'generic-csv',
            rows,
            openingBalance: '0.00',
            closingBalance: '100.00',
            sourceChecksum: 'source-1',
          },
          adapter,
        ),
      ),
    )
    assert.equal(Number(first.imported ?? 0) + Number(retry.imported ?? 0), 1)
    assert.equal([first, retry].filter((result) => result.duplicate === true).length, 1)

    const updated = await call(
      'account.importBankStatement',
      {
        id: 'statement-2',
        bankAccountId: 'primary-bank',
        profileId: 'generic-csv',
        rows: [{ ...rows[0], state: 'posted' }],
        openingBalance: '0.00',
        closingBalance: '100.00',
        sourceChecksum: 'source-2',
      },
      adapter,
    )
    assert.equal(updated.updated, 1)
    const versions = (await call(
      'account_wave2_probe.rows',
      { model: 'account.BankTransactionVersion' },
      adapter,
    )) as unknown as Row[]
    assert.equal(versions.length, 2)
    assert.deepEqual(versions.map((row) => row.providerState).sort(), ['pending', 'posted'])
  } finally {
    await adapter.close()
  }
})

test('account cash: explainable match, partial reconciliation, aging, and undo keep the ledger aligned', async () => {
  const adapter = await boot()
  try {
    await call(
      'account.createInvoice',
      {
        id: 'INV-1',
        journalId: 'sales',
        moveType: 'out_invoice',
        partnerId: 'customer',
        invoiceDate: '2026-08-15T00:00:00.000Z',
        description: 'Subscription',
        quantity: '1',
        priceUnit: '100.00',
        lineAccountId: 'revenue',
        counterpartAccountId: 'receivable',
      },
      adapter,
    )
    await call('account.postMove', { id: 'INV-1' }, adapter)
    await call(
      'account.importBankStatement',
      {
        id: 'statement-1',
        bankAccountId: 'primary-bank',
        profileId: 'generic-csv',
        rows: [
          {
            date: '2026-08-18',
            amount: '100.00',
            reference: 'INV-1',
            externalId: 'bank-1',
            state: 'posted',
            partnerId: 'customer',
          },
        ],
        openingBalance: '0.00',
        closingBalance: '100.00',
        sourceChecksum: 'source-1',
      },
      adapter,
    )
    const [transaction] = (await call(
      'account_wave2_probe.rows',
      { model: 'account.BankTransaction' },
      adapter,
    )) as unknown as Row[]
    const suggested = await call(
      'account.suggestBankMatches',
      { transactionId: transaction?.id, ruleId: 'exact' },
      adapter,
    )
    assert.equal(suggested.ok, true)
    assert.ok(Number((suggested.candidates as Row[])[0]?.score) >= 80)
    assert.equal(suggested.ambiguous, false)

    const duplicateAllocation = await call(
      'account.postBankReconciliation',
      {
        id: 'reconcile-duplicate',
        transactionId: transaction?.id,
        allocations: [
          { moveLineId: 'INV-1:counterpart', amount: '60.00' },
          { moveLineId: 'INV-1:counterpart', amount: '40.00' },
        ],
      },
      adapter,
    )
    assert.equal(duplicateAllocation.ok, false)
    assert.equal((duplicateAllocation.errors as Row[])[0]?.code, 'account.error.reconcileAllocationDuplicate')
    assert.deepEqual(
      await call(
        'account_wave2_probe.rows',
        { model: 'account.Move', id: 'reconcile-duplicate:move' },
        adapter,
      ),
      [],
    )

    const reconciled = await call(
      'account.postBankReconciliation',
      {
        id: 'reconcile-1',
        transactionId: transaction?.id,
        allocations: [{ moveLineId: 'INV-1:counterpart', amount: '100.00' }],
        actorId: 'accountant',
        reason: 'Bank reference confirmed',
        ruleId: 'exact',
        ruleVersion: 1,
      },
      adapter,
    )
    assert.equal(reconciled.ok, true, JSON.stringify(reconciled.errors))
    const aging = await call(
      'account.receivableAging',
      { cutoff: '2026-08-31', partnerId: 'customer' },
      adapter,
    )
    assert.equal((aging.rows as Row[]).length, 0)

    const undone = await call(
      'account.undoBankReconciliation',
      {
        id: 'reconcile-1',
        reversalId: 'reconcile-1:reversal',
        accountingDate: '2026-09-01',
        actorId: 'controller',
        reason: 'Wrong customer',
      },
      adapter,
    )
    assert.equal(undone.ok, true, JSON.stringify(undone.errors))
    const restored = await call(
      'account.receivableAging',
      { cutoff: '2026-09-01', partnerId: 'customer' },
      adapter,
    )
    assert.equal((restored.rows as Row[]).length, 1)
    assert.equal((restored.rows as Row[])[0]?.amount, '100.00')
    assert.equal((restored.rows as Row[])[0]?.moveName !== undefined, true)
    // Aging reads the books as they stood on the cutoff: the bank payment of 18/08 had not
    // arrived on 17/08, and the undo booked on 01/09 had not happened on 31/08.
    const before = await call(
      'account.receivableAging',
      { cutoff: '2026-08-17', partnerId: 'customer' },
      adapter,
    )
    assert.deepEqual(
      (before.rows as Row[]).map((row) => [row.moveId, row.amount]),
      [['INV-1', '100.00']],
    )
    const settled = await call(
      'account.receivableAging',
      { cutoff: '2026-08-31', partnerId: 'customer' },
      adapter,
    )
    assert.equal((settled.rows as Row[]).length, 0)
    const partial = (
      (await call(
        'account_wave2_probe.rows',
        { model: 'account.PartialReconcile', id: 'reconcile-1:partial:1' },
        adapter,
      )) as unknown as Row[]
    )[0]
    assert.equal(partial?.state, 'reversed')
    assert.equal(partial?.reversalReason, 'Wrong customer')
  } finally {
    await adapter.close()
  }
})

test('account cash: cash differences stay draft and follow-up retries stay singular', async () => {
  const adapter = await boot()
  try {
    const counted = await call(
      'account.createCashCount',
      {
        id: 'count-1',
        bankAccountId: 'primary-bank',
        countedAt: '2026-08-20T10:00:00.000Z',
        countedBy: 'cashier',
        actualBalance: '5.00',
      },
      adapter,
    )
    assert.equal(counted.difference, '5.00')
    const approved = await call(
      'account.approveCashCountDifference',
      {
        id: 'count-1',
        moveId: 'count-1:move',
        differenceAccountId: 'difference',
        approvedBy: 'controller',
      },
      adapter,
    )
    assert.equal(approved.posted, false)
    assert.equal(
      (
        (await call(
          'account_wave2_probe.rows',
          { model: 'account.Move', id: 'count-1:move' },
          adapter,
        )) as unknown as Row[]
      )[0]?.state,
      'draft',
    )

    await call(
      'account.saveFollowUpCase',
      {
        id: 'follow-customer',
        partnerId: 'customer',
        snapshot: { cutoff: '2026-08-31', amount: '100.00' },
      },
      adapter,
    )
    const message = {
      id: 'message-1',
      caseId: 'follow-customer',
      channel: 'email',
      templateKey: 'payment-reminder',
      templateVersion: 'v1',
      idempotencyKey: 'customer:2026-08-31:v1',
      consent: true,
      scheduledAt: '2026-09-01T02:00:00.000Z',
    }
    assert.equal((await call('account.queueFollowUpMessage', message, adapter)).duplicate, false)
    assert.equal(
      (await call('account.queueFollowUpMessage', { ...message, id: 'message-2' }, adapter)).duplicate,
      true,
    )
    assert.equal(
      (
        (await call(
          'account_wave2_probe.rows',
          { model: 'account.FollowUpMessage' },
          adapter,
        )) as unknown as Row[]
      ).length,
      1,
    )
  } finally {
    await adapter.close()
  }
})

test('account cash: a period does not close over unmatched bank lines or unbooked cash differences (D12)', async () => {
  const adapter = await boot()
  const steps = async () => {
    const refreshed = await call('account.refreshClosePeriod', { id: 'close:2026-08' }, adapter)
    assert.equal(refreshed.ok, true, JSON.stringify(refreshed))
    const period = refreshed.period as Row
    return Object.fromEntries(
      (period.steps as Row[])
        .filter((row) => ['bank_reconciled', 'cash_counted'].includes(String(row.code)))
        .map((row) => [row.code, [row.required, row.state, (row.evidence as Row).count]]),
    )
  }
  try {
    await call(
      'account.createClosePeriod',
      { id: 'close:2026-08', periodKey: '2026-08', dateFrom: '2026-08-01', dateTo: '2026-08-31' },
      adapter,
    )
    await call(
      'account.importBankStatement',
      {
        id: 'statement-close',
        bankAccountId: 'primary-bank',
        profileId: 'generic-csv',
        rows: [
          // Last month's line still open counts; a pending one and one after the period do not.
          { date: '2026-07-30', amount: '40.00', reference: 'OLD', externalId: 'close-1', state: 'posted' },
          { date: '2026-08-18', amount: '30.00', reference: 'NEW', externalId: 'close-2', state: 'posted' },
          { date: '2026-08-31', amount: '20.00', reference: 'PEND', externalId: 'close-3', state: 'pending' },
          { date: '2026-09-01', amount: '10.00', reference: 'NEXT', externalId: 'close-4', state: 'posted' },
        ],
        openingBalance: '0.00',
        closingBalance: '100.00',
        sourceChecksum: 'source-close',
      },
      adapter,
    )
    await call(
      'account.createCashCount',
      {
        id: 'count-close',
        bankAccountId: 'primary-bank',
        countedAt: '2026-08-20T10:00:00.000Z',
        countedBy: 'cashier',
        actualBalance: '5.00',
      },
      adapter,
    )
    // An older version stored a released line this way; it is as open as the other one.
    await adapter.exec(
      `UPDATE "${tableNameFor('account.BankTransaction')}" SET "reconcileState" = 'unreconciled' WHERE "externalId" = 'close-1'`,
    )
    assert.deepEqual(await steps(), {
      bank_reconciled: [true, 'blocked', 2],
      cash_counted: [true, 'blocked', 1],
    })

    await call(
      'account.approveCashCountDifference',
      {
        id: 'count-close',
        moveId: 'count-close:move',
        differenceAccountId: 'difference',
        approvedBy: 'controller',
      },
      adapter,
    )
    await adapter.run(
      `UPDATE account_bank_transaction SET "reconcileState" = 'reconciled' WHERE "reference" IN ('OLD', 'NEW')`,
      [],
    )
    assert.deepEqual(await steps(), {
      bank_reconciled: [true, 'complete', 0],
      cash_counted: [true, 'complete', 0],
    })
  } finally {
    await adapter.close()
  }
})

test('account cash: a transfer memo that wraps the document number still counts as its reference', async () => {
  // Either side may hold the other; banks drop the slashes and spaces.
  assert.equal(referenceMatches('INV/2026/0001', ['INV/2026/0001']), true)
  assert.equal(referenceMatches('0001', ['INV/2026/0001']), true)
  assert.equal(referenceMatches('CT DEN:123 TT INV/2026/0001 thanh toan', ['INV/2026/0001']), true)
  assert.equal(referenceMatches('MBVCB.123.INV20260001.CT tu', ['INV/2026/0001', null]), true)
  assert.equal(referenceMatches('TT INV/2026/0002', ['INV/2026/0001']), false)
  // A short number turning up inside a long memo is chance, not a reference.
  assert.equal(referenceMatches('CT DEN 12345 thanh toan', ['123']), false)
  assert.equal(referenceMatches('', ['INV/2026/0001']), false)
  assert.equal(referenceMatches('   ', ['INV/2026/0001']), false)

  const adapter = await boot()
  try {
    await call(
      'account.createInvoice',
      {
        id: 'INV-MEMO',
        journalId: 'sales',
        moveType: 'out_invoice',
        partnerId: 'customer',
        invoiceDate: '2026-08-15T00:00:00.000Z',
        description: 'Subscription',
        quantity: '1',
        priceUnit: '100.00',
        lineAccountId: 'revenue',
        counterpartAccountId: 'receivable',
      },
      adapter,
    )
    await call('account.postMove', { id: 'INV-MEMO' }, adapter)
    const name = String(((await call('account.getMove', { id: 'INV-MEMO' }, adapter)) as Row).name)
    await call(
      'account.importBankStatement',
      {
        id: 'statement-memo',
        bankAccountId: 'primary-bank',
        profileId: 'generic-csv',
        rows: [
          {
            date: '2026-08-16',
            amount: '100.00',
            reference: `CT DEN:998 TT ${name} thanh toan`,
            externalId: 'memo-1',
            state: 'posted',
          },
        ],
        openingBalance: '0.00',
        closingBalance: '100.00',
        sourceChecksum: 'source-memo',
      },
      adapter,
    )
    const [transaction] = (await call(
      'account_wave2_probe.rows',
      { model: 'account.BankTransaction' },
      adapter,
    )) as unknown as Row[]
    const suggested = await call(
      'account.suggestBankMatches',
      { transactionId: transaction?.id, ruleId: 'exact' },
      adapter,
    )
    assert.deepEqual((suggested.candidates as Row[])[0]?.reasons, [
      'exact_amount',
      'reference',
      'date_window',
    ])
  } finally {
    await adapter.close()
  }
})

test('account cash: one of two saves of a matching rule wins, and suggestions answer what is kept', async () => {
  const adapter = await boot()
  try {
    const rows = async (model: string) =>
      (await call('account_wave2_probe.rows', { model }, adapter)) as unknown as Row[]
    const save = (input: Row) =>
      call('account.saveMatchRule', { id: 'exact', name: 'Exact', ...input }, adapter)
    const refused = (result: Row) =>
      (result.errors as Row[] | undefined)?.map(({ field, code }) => [field, code])
    const concurrent = [['version', 'account.error.matchRuleConcurrent']]
    const weights = { amount: 10, reference: 20, partner: 10, date: 10 }
    const off = { version: 2, weights, minimumScore: 5, active: false }
    const on = { version: 2, weights: { ...weights, amount: 30 }, minimumScore: 5, active: true }

    // Both read version 1 and save at the same time.
    const raced = await Promise.all([save(off), save(on)])
    assert.equal(raced.filter((result) => result.ok === true).length, 1)
    const won = raced[0]!.ok === true ? off : on
    const lost = won === off ? on : off
    assert.deepEqual(refused(raced[won === off ? 1 : 0]!), concurrent)
    const held = async () => (await rows('account.MatchRule'))[0]!
    const { version, active, weights: kept } = await held()
    assert.deepEqual(
      { version, active, weights: kept },
      { version: 2, active: won.active, weights: won.weights },
    )

    // The winner sent again is the same save; the loser and a skipped version are not.
    assert.equal((await save(won)).ok, true)
    for (const input of [lost, { ...lost, version: 4 }])
      assert.deepEqual(refused(await save(input)), concurrent)
    assert.deepEqual((await held()).weights, won.weights)

    // Read again, the next save is the next version; switched off, the older form cannot switch it on.
    assert.equal((await save({ ...off, version: 3 })).ok, true)
    assert.deepEqual(refused(await save({ ...on, version: 3 })), concurrent)
    assert.equal((await held()).active, false)

    // A caller that names no version cannot change the rule; the content held makes no version.
    const { version: _, ...unversioned } = off
    assert.deepEqual(refused(await save({ ...unversioned, name: 'Renamed' })), [
      ['version', 'account.error.versionRequired'],
    ])
    assert.equal((await save(unversioned)).ok, true)
    assert.deepEqual([(await held()).version, (await held()).name], [3, 'Exact'])

    // Two people adding the same new rule: one content is kept.
    const added = await Promise.all(
      ['First', 'Second'].map((name) => call('account.saveMatchRule', { id: 'new', name }, adapter)),
    )
    assert.equal(added.filter((result) => result.ok === true).length, 1)

    await call(
      'account.createInvoice',
      {
        id: 'INV-9',
        journalId: 'sales',
        moveType: 'out_invoice',
        partnerId: 'customer',
        invoiceDate: '2026-08-18',
        description: 'INV-9',
        quantity: '1',
        priceUnit: '100.00',
        lineAccountId: 'revenue',
        counterpartAccountId: 'receivable',
      },
      adapter,
    )
    assert.equal((await call('account.postMove', { id: 'INV-9' }, adapter)).ok, true)
    await call(
      'account.importBankStatement',
      {
        id: 'statement-9',
        bankAccountId: 'primary-bank',
        profileId: 'generic-csv',
        rows: [
          { date: '2026-08-30', amount: '100.00', reference: 'none', externalId: 'b9', state: 'posted' },
        ],
        openingBalance: '0.00',
        closingBalance: '100.00',
        sourceChecksum: 'source-9',
      },
      adapter,
    )
    const transactionId = (await rows('account.BankTransaction'))[0]!.id
    const suggest = () => call('account.suggestBankMatches', { transactionId, ruleId: 'exact' }, adapter)
    assert.equal((await suggest()).ok, false, 'a rule switched off suggests nothing')
    assert.equal((await save({ ...on, version: 4 })).ok, true)
    const answered = async (score: number) => {
      const [candidate] = (await suggest()).candidates as Row[]
      const stored = (await rows('account.MatchSuggestion')).find((row) => row.id === candidate!.id)
      for (const [key, value] of Object.entries(candidate!)) assert.deepEqual(stored![key], value, key)
      assert.equal(candidate!.score, score)
      return candidate!
    }
    const first = await answered(30)
    assert.deepEqual(await answered(30), first, 'asked again, it is the suggestion already kept')
    // One kept with another score, as two saves of one version used to leave, is put right.
    await adapter.run(
      `UPDATE ${adapter.quoteIdent(tableNameFor('account.MatchSuggestion'))} SET score=10 WHERE id=?`,
      [String(first.id)],
    )
    assert.deepEqual(await answered(30), first)
    assert.equal((await save({ ...on, version: 5, weights })).ok, true)
    assert.equal((await answered(10)).ruleVersion, 5)
  } finally {
    await adapter.close()
  }
})
