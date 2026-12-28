import { withoutGlobalSearchDialog } from './helpers/shell.ts'
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { seedAccountingTestFixture } from './accounting-test-fixture.ts'
import { recordCommandInput } from '../packages/faifosuite/src/ui/client/record-runtime.tsx'
import { entryForm } from '../packages/faifosuite/src/modules/account_backend/screens/entries/form.ts'

const bootEntries = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'acme', branches: null }
  const fixture = (name: string, input: Record<string, unknown>) => app.fixture.call(name, input, { scope })

  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' })
  await seedAccountingTestFixture(fixture)
  await fixture('user.createUser', {
    id: 'admin',
    login: 'admin',
    password: 'correct horse',
    name: 'Administrator',
    defaultCompanyId: 'acme',
    superuser: true,
  })
  await fixture('user.grantCompany', { id: 'admin:acme', userId: 'admin', companyId: 'acme' })
  await app.client.login({ login: 'admin', password: 'correct horse' })
  return app
}

const PATH = '/admin/accounting/entries'
const page = { headers: { accept: 'text/html' }, redirect: 'manual' } as const

test('journal entries keep their search, counts and links, and an old create address opens the modal', async (t) => {
  const app = await bootEntries(t)
  assert.equal((await app.client.get(`${PATH}?lang=vi`, page)).status, 200)
  const journals = (await app.client.call<Row[]>('account.listJournals', {})).value
  const journalId = String(journals.find((row) => row.type === 'general')?.id)
  for (const [id, ref] of [
    ['draft-search-entry', 'NEEDLE-ENTRY'],
    ['draft-other-entry', 'OTHER'],
  ])
    await app.client.call('account.createMove', { id, journalId, moveType: 'entry', ref })

  const list = await app.client.get(`${PATH}?lang=vi&q=NEEDLE-ENTRY`, page)
  const html = withoutGlobalSearchDialog(await list.text())
  assert.match(html, /data-ui="list-page"/)
  assert.match(html, /NEEDLE-ENTRY/)
  assert.doesNotMatch(html, />OTHER</)
  assert.match(html, /href="\/admin\/accounting\/entries\/draft-search-entry\?lang=vi/)
  assert.match(html, /Tổng bút toán: 2/)
  assert.doesNotMatch(html, /mail\.chatter/)

  const old = await app.client.get(`${PATH}?lang=vi&state=draft&q=NEEDLE-ENTRY&create=1`, page)
  assert.equal(old.status, 303)
  const target = new URL(old.headers.get('location')!, 'http://ket.local')
  assert.equal(target.pathname, PATH)
  assert.equal(target.searchParams.get('record'), 'account.entry:new')
  assert.equal(target.searchParams.get('q'), 'NEEDLE-ENTRY')
  assert.equal(target.searchParams.has('create'), false)

  assert.equal((await app.client.request(`${PATH}?lang=vi`, { method: 'PUT' })).status, 405)
})

test('a new entry offers the general journal first, says what is refused and is saved once', async (t) => {
  const app = await bootEntries(t)
  await app.client.get(`${PATH}?lang=vi`, page)
  const context = await app.client.get(`${PATH}/new/context?lang=vi`)
  assert.equal(context.status, 200)
  const { data } = (await context.json()) as {
    data: { edit: boolean; choices: Record<string, Row[]>; relations: Record<string, Row> }
  }
  assert.equal(data.edit, true)
  const journals = (await app.client.call<Row[]>('account.listJournals', {})).value
  const offered = data.choices.journalId!.map((option) => option.value).filter(Boolean)
  assert.equal(offered.length, journals.length)
  assert.equal(journals.find((row) => row.id === offered[0])?.type, 'general')
  assert.ok(data.relations.partnerId)
  // An entry that exists is a page, never this form.
  assert.equal((await app.client.get(`${PATH}/any/context?lang=vi`)).status, 404)

  assert.deepEqual(
    [{}, { journalId: 'misc', date: 'hôm nay' }].map((input) => {
      const checked = recordCommandInput({ form: entryForm }, input)
      return checked.ok ? [] : checked.issues.map((issue) => issue.field)
    }),
    [['journalId'], ['date']],
  )

  // The form sends its own id, so an unknown result can be sent again.
  const input = {
    id: 'entry-retry-token',
    journalId: offered[0],
    moveType: 'entry',
    date: '2026-08-27',
    accountingDate: '2026-08-27',
    documentDate: '2026-08-27',
    ref: 'Bút toán retry',
  }
  for (let attempt = 0; attempt < 2; attempt += 1) await app.client.call('account.createMove', input)
  const entries = (await app.client.call<Row[]>('account.listMoves', { moveType: 'entry' })).value
  assert.equal(entries.filter((row) => row.id === input.id).length, 1)
  assert.equal(entries.find((row) => row.id === input.id)?.ref, 'Bút toán retry')
  assert.equal((await app.client.get(`${PATH}/entry-retry-token?lang=vi`, page)).status, 200)
})
