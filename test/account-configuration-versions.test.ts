// Two people edit the same accounting settings. The server asks every edit which version it read, so
// the later one is refused instead of quietly putting back what the earlier one changed.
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

const probe = defineModule({
  name: 'account_rule_probe',
  depends: ['account'],
  functions: {
    // Only a country edition lists the matching rules.
    rules: defineFn({
      input: {},
      effects: ['read:account.MatchRule'],
      handler: (ctx) => ctx.db.select('account.MatchRule', {}),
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
const refusal = (result: Row) => {
  assert.equal(result.ok, false, 'the command must be refused')
  const { field, code } = (result.errors as Row[])[0]!
  return { field, code }
}

async function seed(adapter: Adapter) {
  await migrateOne(adapter, manifest)
  await done(adapter, 'partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await done(adapter, 'company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'USD' })
  for (const [id, code, name, accountType] of [
    ['bank', 'BANK', 'Bank', 'asset_cash'],
    ['clearing', 'CLEAR', 'Clearing', 'asset_current'],
    ['suspense', 'SUSP', 'Suspense', 'asset_current'],
    ['revenue', 'REV', 'Revenue', 'income'],
    ['other-revenue', 'REV2', 'Other revenue', 'income'],
    ['third-revenue', 'REV3', 'Third revenue', 'income'],
  ])
    await done(adapter, 'account.saveAccount', { id, code, name, accountType })
  await done(adapter, 'account.saveJournal', {
    id: 'bank-journal',
    name: 'Bank',
    code: 'BNK',
    type: 'bank',
    defaultAccountId: 'bank',
  })
}

type Setting = {
  what: string
  save: string
  /** Where its rows are, when they carry a revision. */
  model?: string
  /** The field that carries the version, and what a save sends in it after reading `held`. */
  version: string
  next: (held: Row) => number
  concurrent: string
  first: Record<string, unknown>
  /** Two edits of the same record that disagree. */
  edits: [Record<string, unknown>, Record<string, unknown>]
  held: (adapter: Adapter) => Promise<Row>
}
const listed = (name: string, id: string) => async (adapter: Adapter) =>
  ((await call(adapter, name, {})) as unknown as Row[]).find((row) => row.id === id)!
const revision = {
  version: 'expectedRevision',
  next: (held: Row) => Number(held.revision ?? 0),
  concurrent: 'account.error.configurationConcurrent',
}
const SETTINGS: Setting[] = [
  {
    what: 'a tax',
    save: 'account.saveTax',
    model: 'account.Tax',
    ...revision,
    first: { id: 'vat', name: 'VAT', typeTaxUse: 'sale', amountType: 'percent', amount: '10' },
    edits: [{ amount: '8' }, { name: 'VAT output' }],
    held: listed('account.listTaxes', 'vat'),
  },
  {
    what: 'an account',
    save: 'account.saveAccount',
    model: 'account.Account',
    ...revision,
    first: { id: 'fees', code: 'FEES', name: 'Fees', accountType: 'expense' },
    edits: [{ name: 'Bank fees' }, { code: 'FEE2' }],
    held: listed('account.listAccounts', 'fees'),
  },
  {
    what: 'a journal',
    save: 'account.saveJournal',
    model: 'account.Journal',
    ...revision,
    first: { id: 'sales', name: 'Sales', code: 'SAL', type: 'sale' },
    edits: [{ name: 'Shop sales' }, { code: 'SHOP' }],
    held: listed('account.listJournals', 'sales'),
  },
  {
    what: 'the default accounts',
    save: 'account.saveDefaults',
    model: 'account.Defaults',
    ...revision,
    first: { taxPriceMode: 'excluded', incomeAccountId: 'revenue' },
    edits: [{ incomeAccountId: 'other-revenue' }, { incomeAccountId: 'third-revenue' }],
    held: (adapter) => call(adapter, 'account.getDefaults'),
  },
  {
    what: 'a bank account',
    save: 'account.saveBankAccount',
    model: 'account.BankAccount',
    ...revision,
    first: {
      id: 'primary-bank',
      name: 'Primary bank',
      journalId: 'bank-journal',
      liquidityAccountId: 'bank',
      clearingAccountId: 'clearing',
      suspenseAccountId: 'suspense',
      currency: 'USD',
    },
    edits: [{ name: 'Main bank' }, { suspenseAccountId: 'clearing' }],
    held: listed('account.listBankAccounts', 'primary-bank'),
  },
  {
    what: 'a matching rule',
    save: 'account.saveMatchRule',
    version: 'version',
    next: (held) => Number(held.version) + 1,
    concurrent: 'account.error.matchRuleConcurrent',
    first: { id: 'rule', name: 'Rule', minimumScore: 60 },
    edits: [{ name: 'Careful rule' }, { minimumScore: 80 }],
    held: listed('account_rule_probe.rules', 'rule'),
  },
]

type Case = (first: Adapter, second: Adapter) => Promise<void>

/** One case on SQLite and, where a server is reachable, on PostgreSQL through two connections. */
const onBoth = (name: string, body: Case) => {
  test(`account configuration: ${name}`, async () => {
    const adapter = sqliteAdapter()
    await adapter.open()
    try {
      await seed(adapter)
      await body(adapter, adapter)
    } finally {
      await adapter.close()
    }
  })
  test(`account configuration PostgreSQL: ${name}`, live, async () => {
    const database = `ket_versions_${process.pid}_${Date.now()}`
    const url = new URL(adminUrl)
    url.pathname = `/${database}`
    const admin = postgresAdapter(adminUrl.toString(), { max: 1 })
    const first = postgresAdapter(url.toString(), { max: 3 })
    const second = postgresAdapter(url.toString(), { max: 3 })
    await admin.open()
    try {
      await admin.exec(`CREATE DATABASE "${database}"`)
      await Promise.all([first.open(), second.open()])
      await seed(first)
      await body(first, second)
    } finally {
      await Promise.allSettled([first.close(), second.close()])
      await admin.exec(`DROP DATABASE IF EXISTS "${database}" WITH (FORCE)`).catch(() => {})
      await admin.close()
    }
  })
}

for (const { what, save, model, version, next, concurrent, first, edits, held } of SETTINGS) {
  const required = { field: version, code: 'account.error.versionRequired' }
  const conflict = { field: version, code: concurrent }

  onBoth(`${what} is not edited without the version that was read`, async (adapter) => {
    await done(adapter, save, first)
    const created = await held(adapter)
    await done(adapter, save, first)
    assert.deepEqual(await held(adapter), created, 'the same save sent again changes nothing')
    assert.deepEqual(refusal(await call(adapter, save, { ...first, ...edits[0] })), required)
    assert.deepEqual(
      refusal(await call(adapter, save, { ...first, ...edits[0], [version]: null })),
      required,
      'an empty version is a missing one',
    )
    assert.deepEqual(await held(adapter), created)
    const input = { ...first, ...edits[0], [version]: next(created) }
    await done(adapter, save, input)
    const edited = await held(adapter)
    assert.notDeepEqual(edited, created)
    await done(adapter, save, input)
    assert.deepEqual(await held(adapter), edited, 'an edit sent again after a lost answer changes nothing')
  })

  // A row written before settings had a version is read at 0, which its first edit sends back as read.
  if (version === 'expectedRevision')
    onBoth(`${what} from before versions is edited with the version its reader gets`, async (adapter) => {
      await done(adapter, save, first)
      await adapter.run(`UPDATE ${adapter.quoteIdent(tableNameFor(model!))} SET revision = NULL`, [])
      const { revision } = await held(adapter)
      assert.equal(revision, 0)
      await done(adapter, save, { ...first, ...edits[0], [version]: revision })
      assert.equal((await held(adapter)).revision, 1)
    })

  onBoth(`the later of two editors of ${what} is refused`, async (one, two) => {
    await done(one, save, first)
    const opened = next(await held(one))
    await done(one, save, { ...first, ...edits[0], [version]: opened })
    const kept = await held(one)
    const late = await call(two, save, { ...first, ...edits[1], [version]: opened })
    assert.deepEqual(refusal(late), conflict)
    assert.equal((late.errors as Row[])[0]!.messageKey, concurrent, 'an open form words it for its reader')
    assert.deepEqual(await held(one), kept, 'the first edit stands')
    // Having read the new version, the second editor saves over it.
    await done(two, save, { ...first, ...edits[0], ...edits[1], [version]: next(kept) })
    assert.notDeepEqual(await held(one), kept)
  })

  onBoth(`two editors of ${what} saving at once leave one edit`, async (one, two) => {
    await done(one, save, first)
    const opened = next(await held(one))
    const answers = await Promise.all([
      call(one, save, { ...first, ...edits[0], [version]: opened }),
      call(two, save, { ...first, ...edits[1], [version]: opened }),
    ])
    assert.equal(answers.filter((answer) => answer.ok === true).length, 1, JSON.stringify(answers))
    assert.deepEqual(refusal(answers.find((answer) => answer.ok !== true)!), conflict)
  })
}

const lock = (id: string, through: string, more: Record<string, unknown> = {}) => ({
  id,
  scope: 'all',
  through,
  reason: 'Close',
  ...more,
})

onBoth('a held lock policy is not changed without the version that was read', async (one, two) => {
  const name = 'account.changePeriodLock'
  const required = { field: 'expectedRevision', code: 'account.error.versionRequired' }
  await done(one, name, lock('january', '2026-01-31'))
  await done(one, name, lock('january', '2026-01-31'))
  const opened = Number((await call(one, 'account.getPeriodPolicy')).revision)
  assert.deepEqual(refusal(await call(one, name, lock('february', '2026-02-28'))), required)
  assert.equal((await call(one, 'account.getPeriodPolicy')).allThrough, '2026-01-31')
  const answers = await Promise.all([
    call(one, name, lock('february', '2026-02-28', { expectedRevision: opened })),
    call(two, name, lock('march', '2026-03-31', { expectedRevision: opened })),
  ])
  assert.equal(answers.filter((answer) => answer.ok === true).length, 1, JSON.stringify(answers))
  assert.equal(refusal(answers.find((answer) => answer.ok !== true)!).code, 'account.error.periodConcurrent')
})
