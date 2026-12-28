import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { boot } from './fixtures/sale/commerce.ts'

const signIn = async (t: TestContext, roleId: string) => {
  const { app, fixture } = await boot(t)
  await app.fixture.call('user.syncRoleTemplates', {}, { actor: 'system:role-templates' })
  await fixture('user.createUser', {
    id: 'reader',
    login: 'reader',
    password: 'test-password',
    name: 'Người dùng',
    defaultCompanyId: 'acme',
  })
  await fixture('user.grantCompany', { id: 'reader-acme', userId: 'reader', companyId: 'acme' })
  assert.equal((await fixture('user.assignRole', { id: 'reader-role', userId: 'reader', roleId })).ok, true)
  const client = app.client.anonymous()
  await client.login({ login: 'reader', password: 'test-password' })
  return client
}

const LISTS = [
  '/admin/accounting/customer-invoices',
  '/admin/accounting/vendor-bills',
  '/admin/accounting/payments',
]

type Answer = {
  href: string
  search: { manager?: Record<string, unknown> & { applyInput: { listKey: string } } }
}

const readList = async (client: Awaited<ReturnType<typeof signIn>>, path: string, href: string) => {
  const response = await client.post(`${path}/read?lang=vi`, JSON.stringify({ href }), {
    headers: { 'content-type': 'application/json' },
  })
  assert.equal(response.status, 200, href)
  return ((await response.json()) as { value: Answer }).value
}

// Every accounting document screen loads units of measure alongside accounts, journals and taxes
// (`account_backend` `common` → `uom.listUnits`), so a role that posts documents must be able to
// read them; without `uom.view` the Commerce accountant met "no permission" on all three lists.
test('the Commerce accountant opens customer invoices, payments and journal entries', async (t) => {
  const client = await signIn(t, 'commerce.accountant')

  const statuses: Record<string, number> = {}
  for (const path of [
    '/admin/accounting/customer-invoices',
    '/admin/accounting/payments',
    '/admin/accounting/entries',
  ])
    statuses[path] = (await client.request(`${path}?lang=vi`)).status
  assert.deepEqual(statuses, {
    '/admin/accounting/customer-invoices': 200,
    '/admin/accounting/payments': 200,
    '/admin/accounting/entries': 200,
  })
})

test('the Commerce accountant filters the documents by a condition of their own', async (t) => {
  const client = await signIn(t, 'commerce.accountant')
  for (const path of LISTS) {
    const { search } = await readList(client, path, `${path}?lang=vi`)
    assert.equal(search.manager?.applyFunction, 'account_backend.applySearchFilter', path)
    // Keeping a search is a grant of its own, which this role does not hold.
    assert.equal(search.manager?.saveFavoriteFunction, undefined, path)
    const applied = await client.call<{ href: string }>('account_backend.applySearchFilter', {
      ...search.manager!.applyInput,
      query: '',
      facets: [],
      groupBy: [],
      customFilters: [{ id: 'own', field: 'name', operator: 'contains', value: 'SAL' }],
    })
    const kept = new URL(applied.value.href, 'http://ket.local').searchParams.get('filter') ?? ''
    assert.match(Buffer.from(kept, 'base64url').toString(), /"value":"SAL"/, path)
    await readList(client, path, applied.value.href)
  }
})

test('a reader who may not call the filter function still narrows the documents by their address', async (t) => {
  const client = await signIn(t, 'commerce.tenant-auditor')
  await assert.rejects(
    client.call('account_backend.applySearchFilter', { listKey: 'account.moves', returnTo: LISTS[0] }),
    (error) => (error as { status: number }).status === 403,
  )
  for (const path of LISTS) {
    assert.equal((await client.get(`${path}?lang=vi`)).status, 200, path)
    const { search, href } = await readList(client, path, `${path}?lang=vi&q=SAL`)
    assert.equal(search.manager, undefined, path)
    assert.match(href, /q=SAL/)
  }
})

test('a new document form opens only for a role that may record the document', async (t) => {
  const accountant = await signIn(t, 'commerce.accountant')
  for (const path of LISTS)
    assert.equal((await accountant.request(`${path}/new?lang=vi`)).status, 200, `${path}/new`)

  const auditor = await signIn(t, 'commerce.tenant-auditor')
  for (const path of LISTS) {
    const opened = await auditor.request(`${path}/new?lang=vi`)
    assert.equal(opened.status, 403, `${path}/new`)
    assert.doesNotMatch(await opened.text(), /<form|type="submit"/, `${path}/new shows no form`)
    // The client asks for the same page as data, and the list's address still takes the older command.
    const asked = await auditor.request(`${path}/new?lang=vi`, { headers: { 'x-faifosuite-page': '1' } })
    assert.equal(asked.status, 403, `${path}/new as data`)
    for (const address of [`${path}/new`, path]) {
      const sent = await auditor.post(`${address}?lang=vi`, new URLSearchParams({ id: 'refused' }), {
        headers: { 'content-type': 'application/x-www-form-urlencoded' },
        redirect: 'manual',
      })
      assert.equal(sent.status, 403, `POST ${address}`)
    }
    assert.doesNotMatch(
      await (await auditor.get(`${path}?lang=vi`)).text(),
      /\/new\?/,
      `${path} offers no form`,
    )
  }
})
