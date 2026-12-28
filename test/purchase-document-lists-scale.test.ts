// The purchase, invoice, bill and payment lists over more partners and days than one statement can name.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setImmediate } from 'node:timers/promises'
import { defineDeployment } from '@faifoapp/ketjs'
import { openStore } from '../apps/faifosuite/config.ts'
import { createCommerceDeployment } from '../packages/faifosuite/src/deployment.ts'
import type { AnyRow } from '../packages/faifosuite/src/modules/backend/row-list.ts'
import { createCommerceTestDeployment } from './commerce-test-deployment.ts'
import {
  insertRows,
  PASSWORD,
  seedAdministrator,
  seedCompany,
  seedDocuments,
} from './fixtures/document-lists.ts'
import { filter, inMemory, LISTS, q, readList, rule, seen, token } from './helpers/document-list.ts'
import { observed } from './helpers/observed-adapter.ts'

/** What SQLite binds by default. Some builds of it take more, and would hide a statement that is too long. */
const SQLITE_BINDS = 32_766

const deployment = defineDeployment({
  ...createCommerceDeployment(async (config) =>
    observed(await openStore(config), ({ bound, sql }) => {
      if (bound > SQLITE_BINDS) throw new Error(`${bound} values bound by ${sql.slice(0, 200)}`)
    }),
  ),
  name: 'document_lists_scale',
})

/** A document's number without a digit of its own for the search to find. */
const lettered = (index: number) =>
  `SAL/${String(index).replace(/\d/gu, (digit) => 'abcdefghij'[Number(digit)]!)}`

/** More partners than one statement can bind on either database, each on a document of its own. */
const MANY = 90_001

test('a list whose documents name more partners than a statement can bind answers as before', async (t) => {
  const app = await createCommerceTestDeployment(deployment, { worker: false })
  t.after(() => app.close())
  await seedCompany(app, 'a')
  await seedAdministrator(app, ['a'])
  await seedDocuments(app, 'a', { partners: MANY, orders: 0, invoices: MANY, bills: 0, payments: 0 })
  const manyNames = new Map(
    Array.from({ length: MANY }, (_, index) => {
      const id = `partner-${String(index).padStart(6, '0')}`
      const name = index % 24 === 0 ? 'Minh Long' : index % 24 === 1 ? '' : `Nguyễn Văn ${index}`
      return [id, name] as const
    }),
  )
  await app.fixture.withTenant('', ({ adapter }) =>
    insertRows(
      adapter,
      'partner.Partner',
      [...manyNames].map(([id, name], index) => ({ id, name, kind: 'company', active: index % 97 !== 0 })),
    ),
  )
  await app.client.login({ login: 'admin', password: PASSWORD })

  const { path, spec, read, args } = LISTS.invoices!
  const listed = new Set(
    (await app.client.call<AnyRow[]>('partner.listPartners', {})).value.map((partner) => partner.id),
  )
  const collection = (await app.client.call<AnyRow[]>(read, args)).value.map((row) => ({
    ...row,
    partnerName: listed.has(row.partnerId) ? manyNames.get(String(row.partnerId)) : undefined,
  })) as AnyRow[]
  assert.equal(collection.length, MANY)
  assert.ok(new Set(collection.filter((row) => row.partnerName).map((row) => row.partnerId)).size > 65_535)

  const either = `filter=${token({
    kind: 'group',
    op: 'or',
    children: [rule('partnerName', 'contains', 'văn'), rule('name', 'contains', '00001')],
  })}`
  const queries = [
    q('a'),
    `${q('a')}&page=3`,
    `${q('a')}&sort=accountingDate:desc&page=2`,
    `${q('a')}&${filter('partnerName', 'isSet')}&${filter('partnerName', 'notContains', '7')}`,
    `${q('a')}&group=state&open=${token(['posted'])}`,
    filter('partnerName', 'isSet'),
    filter('partnerName', 'isNotSet'),
    filter('partnerName', 'notContains', 'a'),
    either,
  ]
  // Narrowing this many in memory holds the process longer than an idle connection stays open.
  const expected = new Map<string, unknown>()
  for (const query of queries) expected.set(query, seen(await inMemory(collection, spec, `${path}?${query}`)))
  await setImmediate()
  for (const [query, before] of expected)
    await t.test(`?${query}`, async () => {
      assert.deepEqual(seen(await readList(app.client, `${path}?${query}`)), before)
    })
})

test('a typed day finds documents that hold only instants over thousands of days', async (t) => {
  const app = await createCommerceTestDeployment(deployment, { worker: false })
  t.after(() => app.close())
  await seedCompany(app, 'a')
  await seedAdministrator(app, ['a'])
  const days = Array.from({ length: 2_500 }, (_, index) =>
    new Date(Date.UTC(2018, 0, 1 + index)).toISOString().slice(0, 10),
  )
  await app.fixture.withTenant('', ({ adapter }) =>
    insertRows(
      adapter,
      'account.Move',
      days.map((day, index) => ({
        id: `move-${index}`,
        companyId: 'a',
        name: lettered(index),
        date: `${day}T05:00:00.000Z`,
        accountingDate: null,
        moveType: 'out_invoice',
        state: 'posted',
        journalId: 'core-sales',
        paymentState: 'paid',
        currency: 'VND',
        amountUntaxed: '1',
        amountTax: '0',
        amountTotal: '1',
      })),
    ),
  )
  await app.client.login({ login: 'admin', password: PASSWORD })
  const { total } = await readList(app.client, `${LISTS.invoices!.path}?${q('1')}`)
  assert.equal(total, days.filter((day) => day.includes('1')).length)
})

test('a typed digit finds documents by many partners and thousands of stored days at once', async (t) => {
  const app = await createCommerceTestDeployment(deployment, { worker: false })
  t.after(() => app.close())
  await seedCompany(app, 'a')
  await seedAdministrator(app, ['a'])
  // Every partner and every day holds a 2: more values than SQLite binds, though the partners alone fit.
  const count = 36_000
  const days = Array.from({ length: 3_000 }, (_, index) =>
    new Date(Date.UTC(2020, 0, 1 + index)).toISOString().slice(0, 10),
  )
  const indexes = Array.from({ length: count }, (_, index) => index)
  await app.fixture.withTenant('', async ({ adapter }) => {
    await insertRows(
      adapter,
      'partner.Partner',
      indexes.map((index) => ({
        id: `partner-${index}`,
        name: `B2B ${index}`,
        kind: 'company',
        active: true,
      })),
    )
    await insertRows(
      adapter,
      'account.Move',
      indexes.map((index) => ({
        id: `move-${String(index).padStart(6, '0')}`,
        companyId: 'a',
        name: lettered(index),
        date: `${days[index % days.length]}T05:00:00.000Z`,
        accountingDate: days[index % days.length],
        moveType: 'out_invoice',
        state: 'posted',
        journalId: 'core-sales',
        partnerId: `partner-${index}`,
        paymentState: 'paid',
        currency: 'VND',
        amountUntaxed: '1',
        amountTax: '0',
        amountTotal: '1',
      })),
    )
  })
  await app.client.login({ login: 'admin', password: PASSWORD })
  const { path } = LISTS.invoices!
  for (const query of [
    q('B2B'),
    q('2'),
    `${q('2')}&sort=amountTotal:asc&page=2`,
    `${q('2')}&${filter('partnerName', 'contains', 'b2b')}`,
    `${q('2')}&${filter('partnerName', 'isNotSet')}`,
  ])
    await t.test(`?${query}`, async () => {
      const { total } = await readList(app.client, `${path}?${query}`)
      assert.equal(total, query.includes(filter('partnerName', 'isNotSet')) ? 0 : count)
    })
})
