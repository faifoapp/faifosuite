// The four configuration lists of Accounting over real HTTP: the page the client opens, the read its
// rows page through, the context its record modal opens with, and the addresses the old forms had.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { recordCommandInput } from '../packages/faifosuite/src/ui/client/record-runtime.tsx'
import { accountForm } from '../packages/faifosuite/src/modules/account_backend/screens/accounts/form.ts'
import { matchRuleForm } from '../packages/faifosuite/src/modules/account_backend/screens/match-rules/form.ts'
import { taxForm } from '../packages/faifosuite/src/modules/account_backend/screens/taxes/form.ts'
import { termLineForm } from '../packages/faifosuite/src/modules/account_backend/screens/payment-terms/form.ts'
import { termRecord } from '../packages/faifosuite/src/modules/account_backend/screens/payment-terms/modal.tsx'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { seedAccountingTestFixture } from './accounting-test-fixture.ts'
import { asRead } from './helpers/setting-revision.ts'

const BASE = '/admin/accounting'
const SCREENS = [
  { path: `${BASE}/accounts`, kind: 'account.account', list: 'account.listAccounts' },
  { path: `${BASE}/journals`, kind: 'account.journal', list: 'account.listJournals' },
  { path: `${BASE}/taxes`, kind: 'account.tax', list: 'account.listTaxes' },
  { path: `${BASE}/terms`, kind: 'account.term', list: 'account.listPaymentTerms' },
] as const

const boot = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'acme', branches: null }
  const fixture = (name: string, input: Record<string, unknown>) => app.fixture.call(name, input, { scope })
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' })
  await seedAccountingTestFixture(fixture)
  const user = async (login: string, superuser: boolean) => {
    await fixture('user.createUser', {
      id: login,
      login,
      password: 'correct horse',
      name: login,
      defaultCompanyId: 'acme',
      superuser,
    })
    await fixture('user.grantCompany', { id: `${login}:acme`, userId: login, companyId: 'acme' })
  }
  await user('admin', true)
  await user('reader', false)
  await fixture('user.saveRole', { id: 'chart-reader', name: 'Chart reader' })
  await fixture('user.assignRole', { id: 'reader-role', userId: 'reader', roleId: 'chart-reader' })
  await fixture('user.grantFunction', {
    id: 'reader-chart',
    roleId: 'chart-reader',
    fnKey: 'account.listAccounts',
  })
  await app.client.login({ login: 'admin', password: 'correct horse' })
  const call = async <T = unknown>(name: string, input: Record<string, unknown> = {}) =>
    (await app.client.call<T>(name, input)).value
  const get = (path: string, headers: Record<string, string> = {}) =>
    app.client.get(path, { headers: { accept: 'text/html', ...headers }, redirect: 'manual' })
  return { app, call, get }
}

test('each configuration list answers a document and the same page as data', async (t) => {
  const { call, get } = await boot(t)
  for (const { path, kind, list } of SCREENS) {
    const page = await get(`${path}?lang=vi`)
    assert.equal(page.status, 200, path)
    const html = await page.text()
    assert.match(html, /data-ui="list-page"/, path)
    assert.match(html, /data-ui="screen-help"|name="screen-help"|screen-help/, path)
    const data = await get(`${path}?lang=vi`, { 'x-faifosuite-page': 'data-v1' })
    assert.equal(data.status, 200, path)
    const payload = (await data.json()) as { data: { list: Row; create: { path: string } }; messages: Row }
    assert.match(payload.data.create.path, new RegExp(`record=${kind.replace('.', '\\.')}(%3A|:)new`))
    assert.deepEqual(payload.data.list.open, { kind: 'record', record: kind })
    const rows = await call<Row[]>(list, {})
    const initial = payload.data.list.initial as { total: number; summary: string }
    assert.equal(initial.total, rows.length, `${path} counts what the ledger holds`)
    assert.ok(initial.summary.length > 0)
    // Only this module's words and the shell's travel with the page.
    assert.ok(
      Object.keys(payload.messages.vi as Row).every((key) => /^(account_backend|backend)\./.test(key)),
    )
  }
})

test('an old form address opens the record over the same list state', async (t) => {
  const { call, get } = await boot(t)
  const target = async (path: string) => {
    const answer = await get(path)
    assert.equal(answer.status, 303, path)
    return new URL(answer.headers.get('location')!, 'http://ket.local')
  }
  for (const { path, kind } of SCREENS) {
    const created = await target(`${path}?lang=vi&q=HTTP&page=2&create=1`)
    assert.equal(created.pathname, path)
    assert.equal(created.searchParams.get('record'), `${kind}:new`)
    assert.equal(created.searchParams.get('q'), 'HTTP')
    assert.equal(created.searchParams.has('create'), false)
    const edited = await target(`${path}?lang=vi&edit=some-id`)
    assert.equal(edited.searchParams.get('record'), `${kind}:some-id`)
  }
  for (const name of ['accounts', 'journals', 'taxes']) {
    const url = await target(
      `${BASE}/${name}/new?lang=vi&returnTo=${encodeURIComponent('https://evil.example/x')}`,
    )
    assert.equal(url.origin, 'http://ket.local')
    assert.equal(url.pathname, `${BASE}/${name}`)
    assert.equal(url.searchParams.has('returnTo'), false)
  }
  const term = (await call<Row[]>('account.listPaymentTerms')).find((row) => row.name === 'Net 30')!
  const line = (term.lines as Row[])[0]!
  const milestone = await target(`${BASE}/terms?lang=vi&editLine=${encodeURIComponent(String(line.id))}`)
  assert.equal(milestone.searchParams.get('record'), `account.term:${String(term.id)}`)
  assert.equal(milestone.searchParams.get('dialog'), 'line')
  assert.equal(milestone.searchParams.get('dialogId'), String(line.id))
})

test('a record context carries the form values, its choices and the refusal words', async (t) => {
  const { call, get } = await boot(t)
  const context = async (path: string) => {
    const answer = await get(path)
    assert.equal(answer.status, 200, path)
    assert.match(answer.headers.get('cache-control') ?? '', /no-store/)
    return (await answer.json()) as {
      data: Row & { record: Row; choices: Record<string, Row[]> }
      messages: Row
    }
  }
  const cash = (await call<Row[]>('account.listAccounts')).find((row) => row.code === 'CASH')!
  const account = await context(`${BASE}/accounts/${String(cash.id)}/context?lang=vi`)
  assert.equal(account.data.record.code, 'CASH')
  assert.equal(account.data.record.active, true)
  assert.equal(account.data.edit, true)
  assert.ok(account.data.choices.accountType!.length > 1)
  assert.ok(
    'account.error.accountCodeCharacters' in account.messages ||
      Object.keys(account.messages).some((key) => key.startsWith('account.error.')),
  )
  const journal = await context(`${BASE}/journals/new/context?lang=vi`)
  assert.equal(journal.data.record.name, '')
  assert.ok(journal.data.choices.defaultAccountId!.some((option) => option.value === cash.id))
  const term = (await call<Row[]>('account.listPaymentTerms')).find((row) => row.name === 'Net 30')!
  const lines = (await context(`${BASE}/terms/${String(term.id)}/context?lang=vi`)).data.lines as Row[]
  assert.equal(lines.length, 1)
  assert.equal((lines[0]!.values as Row).nbDays, '30')
  assert.equal((await get(`${BASE}/accounts/missing/context`)).status, 404)
})

test('a reader of the chart sees its rows, cannot create, and is refused the other lists', async (t) => {
  const { app, get } = await boot(t)
  await app.client.login({ login: 'reader', password: 'correct horse' })
  const page = await get(`${BASE}/accounts?lang=vi`, { 'x-faifosuite-page': 'data-v1' })
  assert.equal(page.status, 200)
  assert.equal(((await page.json()) as { data: Row }).data.create, null)
  assert.equal((await get(`${BASE}/accounts/new/context`)).status, 403)
  // A person who follows such an address reads the product's own page about it, not a bare word.
  for (const name of ['', '/journals', '/trial-balance', '/period-closes', '/defaults', '/nettings']) {
    const page = await get(`${BASE}${name}?lang=vi`, { accept: 'text/html' })
    assert.equal(page.status, 403, name)
    assert.match(await page.text(), /<title>Bạn không có quyền mở màn hình này/, name)
  }
  for (const name of ['journals', 'taxes', 'terms']) {
    assert.equal((await get(`${BASE}/${name}`)).status, 403, name)
    assert.equal((await get(`${BASE}/${name}/new/context`)).status, 403, name)
    const read = await get(`${BASE}/${name}/read?href=${encodeURIComponent(`${BASE}/${name}`)}`)
    assert.notEqual(read.status, 200, name)
  }
})

test('emptying the account of a journal or a tax clears it, and an archived record leaves the pickers', async (t) => {
  const { call, get } = await boot(t)
  const account = (await call<Row[]>('account.listAccounts')).find((row) => row.code === 'CASH')!
  const journal = { id: 'misc', code: 'MISC9', name: 'Tổng hợp', type: 'general', active: true }
  await call('account.saveJournal', { ...journal, defaultAccountId: account.id })
  await call('account.saveJournal', {
    ...journal,
    ...(await asRead(call, 'account.saveJournal', 'misc')),
    defaultAccountId: null,
  })
  const held = async (id: string) =>
    (await call<Row[]>('account.listJournals', { includeArchived: true })).find((row) => row.id === id)
  assert.equal((await held('misc'))!.defaultAccountId ?? null, null)
  await call('account.saveJournal', {
    ...journal,
    ...(await asRead(call, 'account.saveJournal', 'misc')),
    active: false,
  })
  assert.equal((await held('misc'))!.active, false)
  assert.equal(
    (await call<Row[]>('account.listJournals')).some((row) => row.id === 'misc'),
    false,
  )
  const tax = {
    id: 'fee',
    name: 'Phí',
    typeTaxUse: 'sale',
    amountType: 'fixed',
    amount: '1250',
    sequence: 25,
    active: true,
  }
  await call('account.saveTax', { ...tax, accountId: account.id })
  await call('account.saveTax', {
    ...tax,
    ...(await asRead(call, 'account.saveTax', 'fee')),
    accountId: null,
  })
  const saved = (await call<Row[]>('account.listTaxes')).find((row) => row.id === 'fee')!
  assert.equal(saved.accountId ?? null, null)
  assert.equal(String(saved.amount), '1250')
  // The form opens with the version it would save over.
  const opened = await get(`${BASE}/taxes/fee/context?lang=vi`)
  assert.equal(((await opened.json()) as { data: { record: Row } }).data.record.revision, '2')
})

test('the forms refuse what the ledger would, before anything is sent', () => {
  const refused = (
    form: Parameters<typeof recordCommandInput>[0]['form'],
    input: Record<string, unknown>,
  ) => {
    const checked = recordCommandInput({ form }, input)
    return checked.ok ? [] : checked.issues.map((issue) => issue.field)
  }
  const account = { id: 'a', code: '111', name: 'Tiền mặt', accountType: 'asset_cash', reconcile: false }
  assert.deepEqual(refused(accountForm, account), [])
  assert.deepEqual(refused(accountForm, { ...account, code: 'ACC INVALID', name: '' }), ['code', 'name'])
  const tax = { name: 'VAT', typeTaxUse: 'sale', amountType: 'percent', amount: '8.5', sequence: '7' }
  const sent = recordCommandInput({ form: taxForm }, { ...tax, validTo: null })
  assert.ok(sent.ok)
  assert.deepEqual([sent.input.amount, sent.input.sequence, sent.input.validTo], ['8.5', 7, null])
  assert.deepEqual(refused(taxForm, { ...tax, amount: 'mười' }), ['amount'])
  const line = { value: 'percent', valueAmount: '100', delayType: 'days_after', nbDays: '-1', sequence: '10' }
  assert.deepEqual(refused(termLineForm, line), ['nbDays'])
  const weights = { amount: '60', reference: '20', partner: '10', date: '0' }
  const rule = { name: 'Theo số tiền', weights, minimumScore: '60', autoApproveScore: '60', active: true }
  const scored = recordCommandInput({ form: matchRuleForm }, rule)
  assert.ok(scored.ok)
  assert.deepEqual(scored.input, {
    ...rule,
    weights: { amount: 60, reference: 20, partner: 10, date: 0 },
    minimumScore: 60,
    autoApproveScore: 60,
  })
  const manual = recordCommandInput({ form: matchRuleForm }, { ...rule, autoApproveScore: '' })
  assert.equal(manual.ok && manual.input.autoApproveScore, null)
  assert.deepEqual(refused(matchRuleForm, { ...rule, autoApproveScore: '59' }), ['autoApproveScore'])
  assert.deepEqual(refused(matchRuleForm, { ...rule, name: ' ', weights: { ...weights, date: '-1' } }), [
    'name',
    'weights.date',
  ])
})

test('a milestone keeps its id while its dialog is open, and the next dialog names another', () => {
  const { input } = termRecord.commands!.line!
  const sent = (dialog: { name: string; params: Record<string, string> }) =>
    input(new FormData(), { dialog, data: { id: 'term' } } as never, {}).id
  const adding = { name: 'line', params: {} }
  assert.equal(sent(adding), sent(adding))
  assert.notEqual(sent(adding), sent({ name: 'line', params: {} }))
  assert.equal(sent({ name: 'line', params: { id: 'held' } }), 'held')
})
