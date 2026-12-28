// The way back from an accounting record: one link on the page, the same in the document and in
// the client's data, to the list as it was searched. The shell shows the place, so nothing else does.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { seedAccountingTestFixture } from './accounting-test-fixture.ts'

const BASE = '/admin/accounting'
type Action = { label: string; href: string }

const crumbs = (html: string): number => html.match(/<nav\b[^>]*data-ui="breadcrumbs"/g)?.length ?? 0

const returns = (html: string): string[] =>
  [...html.matchAll(/<a\b[^>]*href="([^"]*)"[^>]*>(?:(?!<\/a>)[\s\S])*?Về danh sách/g)].map((match) =>
    match[1]!.replaceAll('&amp;', '&'),
  )

test('an accounting record links back to its list as it was searched, without breadcrumbs', async (t) => {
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
    name: 'admin',
    defaultCompanyId: 'acme',
    superuser: true,
  })
  await fixture('user.grantCompany', { id: 'admin:acme', userId: 'admin', companyId: 'acme' })
  await app.client.login({ login: 'admin', password: 'correct horse' })
  // A line on a reconcilable account would have to name its partner.
  const accounts = (await app.client.call<Row[]>('account.listAccounts', {})).value.filter(
    (row) => !row.reconcile,
  )
  const journals = (await app.client.call<Row[]>('account.listJournals', {})).value
  const line = (sourceKey: string, account: Row, debit: string, credit: string) => ({
    sourceKey,
    accountId: String(account.id),
    description: sourceKey,
    debit,
    credit,
  })
  const prepared = (
    await app.client.call<Row>('account.prepareOpeningBatch', {
      id: 'opening-1',
      accountingDate: '2026-01-01',
      journalId: String(journals.find((row) => row.type === 'general')!.id),
      sourceChecksum: 'a'.repeat(64),
      controlDebit: '1000',
      controlCredit: '1000',
      lines: [line('one', accounts[0]!, '1000', '0'), line('two', accounts[1]!, '0', '1000')],
    })
  ).value
  assert.equal(prepared.ok, true, JSON.stringify(prepared))
  await app.client.call('account.createClosePeriod', {
    id: 'close-1',
    periodKey: '2026-06',
    dateFrom: '2026-06-01',
    dateTo: '2026-06-30',
  })

  const page = async (path: string) => {
    const document = await app.client.get(path, { headers: { accept: 'text/html' } })
    assert.equal(document.status, 200, path)
    const data = await app.client.get(path, { headers: { 'x-faifosuite-page': 'data-v1' } })
    assert.equal(data.status, 200, path)
    return {
      html: await document.text(),
      data: ((await data.json()) as { data: { back?: string; actions?: Action[] } }).data,
    }
  }

  for (const { list, id } of [
    { list: `${BASE}/opening-balances`, id: 'opening-1' },
    { list: `${BASE}/period-closes`, id: 'close-1' },
  ]) {
    const searched = `${list}?lang=vi&q=2026`
    const { html, data } = await page(
      `${list}/${id}?lang=vi&returnTo=${encodeURIComponent(`${searched}#row=${id}`)}`,
    )
    assert.equal(crumbs(html), 0, list)
    assert.equal(data.back, `${searched}#row=${id}`)
    assert.deepEqual(returns(html), [`${searched}#row=${id}`], list)
    // A question about the record keeps the way back for when it is answered.
    const question = data.actions?.find((action) => action.href.includes('dialog='))
    assert.ok(question, `${list} asks before it changes the books`)
    assert.equal(
      new URL(question.href, 'http://ket.local').searchParams.get('returnTo'),
      `${searched}#row=${id}`,
    )
    // Anything that is not this list is ignored, and the scope stays.
    for (const elsewhere of ['https://evil.example/', '//evil.example/', '/admin/sales/orders'])
      assert.equal(
        (await page(`${list}/${id}?lang=en&returnTo=${encodeURIComponent(elsewhere)}`)).data.back,
        `${list}?lang=en`,
      )
  }

  const create = (await page(`${BASE}/opening-balances/new?lang=vi`)).html
  assert.equal(crumbs(create), 0)
  assert.deepEqual(returns(create), [`${BASE}/opening-balances?lang=vi`])
  // A page the menu opens has neither, as the sales orders list.
  for (const path of [
    '',
    '/entries',
    '/opening-balances',
    '/period-closes',
    '/follow-ups',
    '/accounts',
    '/journals',
    '/taxes',
    '/terms',
    '/defaults',
    '/audit-log',
    '/general-ledger',
    '/partner-statement',
    '/trial-balance',
    '/books',
    '/nettings',
  ]) {
    const { html } = await page(`${BASE}${path}?lang=vi`)
    assert.equal(crumbs(html), 0, path)
    assert.deepEqual(returns(html), [], path)
  }
})
