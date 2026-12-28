// The purchase, invoice, bill and payment lists as the database narrows them: the same rows, order,
// pages and groups as narrowing the whole collection in memory, within one company, for one reader.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import { defineDeployment, tableNameFor } from '@faifoapp/ketjs'
import { openStore } from '../apps/faifosuite/config.ts'
import { createCommerceDeployment } from '../packages/faifosuite/src/deployment.ts'
import type { AnyRow } from '../packages/faifosuite/src/modules/backend/row-list.ts'
import type { RowListAnswer } from '../packages/faifosuite/src/modules/backend/row-list-read.ts'
import { createCommerceTestDeployment } from './commerce-test-deployment.ts'
import {
  PASSWORD,
  seedAdministrator,
  seedCompany,
  seedDocuments,
  seedPartners,
} from './fixtures/document-lists.ts'
import { filter, inMemory, LISTS, q, readList, rule, seen, token } from './helpers/document-list.ts'
import { observed, type Statement } from './helpers/observed-adapter.ts'

const statements: Statement[] = []
const faifosuite = createCommerceDeployment(async (config) =>
  observed(await openStore(config), (statement) => statements.push(statement)),
)
const deployment = defineDeployment({
  ...faifosuite,
  name: 'document_lists',
  permissions: {
    ...faifosuite.permissions,
    roleTemplates: {
      ...faifosuite.permissions?.roleTemplates,
      // Reads purchase orders, and no partner.
      'test.order-reader': {
        version: 1,
        labels: { vi: 'Đọc đơn mua', en: 'Order reader' },
        bundles: ['purchase.view', 'purchase_backend.view'],
      },
    },
  },
})

const SIZES = { partners: 40, orders: 420, invoices: 150, bills: 150, payments: 150 }

const boot = async (t: TestContext) => {
  const app = await createCommerceTestDeployment(deployment, { worker: false })
  t.after(() => app.close())
  for (const company of ['a', 'b']) await seedCompany(app, company)
  await seedAdministrator(app, ['a', 'b'])
  await seedPartners(app, SIZES.partners)
  await seedDocuments(app, 'a', SIZES)
  await seedDocuments(app, 'b', { ...SIZES, orders: 24, invoices: 8, bills: 8, payments: 8 })
  await app.client.login({ login: 'admin', password: PASSWORD })
  return app
}
type App = Awaited<ReturnType<typeof boot>>

const COMMON = [
  '',
  'page=2',
  'page=999',
  q('nguyễn'),
  q('ĐỖ THỊ'),
  q('minh long'),
  q('0001'),
  q('10% & co_op'),
  q('không có ai'),
  filter('name', 'contains', '00004'),
  filter('name', 'notContains', '1'),
  filter('partnerName', 'contains', 'Ánh'),
  filter('partnerName', 'startsWith', 'nguyễn'),
  filter('partnerName', 'equals', 'Minh Long'),
  filter('partnerName', 'notEquals', 'Minh Long'),
  filter('partnerName', 'notContains', 'n'),
  filter('partnerName', 'isSet'),
  filter('partnerName', 'isNotSet'),
  `${filter('partnerName', 'contains', 'long')}&${filter('name', 'contains', '1')}`,
  `filter=${token({
    kind: 'group',
    op: 'or',
    children: [rule('partnerName', 'contains', 'đông'), rule('name', 'contains', '00001')],
  })}`,
]

const ORDERS = [
  ...COMMON,
  'sort=name:asc',
  'sort=name:desc&page=3',
  'sort=dateOrder:asc',
  'sort=amountTotal:asc',
  'sort=amountTotal:desc&page=2',
  'sort=name:asc&page=2',
  'sort=amountTotal:asc&sort=name:desc&page=2',
  filter('amountTotal', 'gt', 50_000),
  filter('amountTotal', 'between', [1_000, 80_000]),
  'group=partnerName',
  `group=partnerName&open=${token(['Minh Long'])}&open=${token([null])}`,
  'group=dateOrder:day',
  'group=dateOrder:week',
  'group=dateOrder:month',
  `group=dateOrder:month&open=${token(['2026-03'])}&sort=amountTotal:asc`,
  `group=partnerName&group=dateOrder:month&open=${token(['Minh Long'])}`,
  `${q('minh')}&group=partnerName`,
]

const DOCUMENTS = [
  ...COMMON,
  'sort=accountingDate:asc',
  'sort=accountingDate:desc&page=2',
  'sort=accountingDate:desc&page=5',
  'sort=accountingDate:asc&page=999',
  `sort=accountingDate:desc&${q('minh')}`,
  'page=4',
  q('2026-03'),
  q('2026-03-1'),
  filter('accountingDate', 'equals', '2026-03-16'),
  filter('accountingDate', 'gte', '2026-06-01'),
  filter('accountingDate', 'lt', '2026-06-01'),
  filter('accountingDate', 'between', ['2026-02-01', '2026-04-30']),
  filter('state', 'equals', 'posted'),
  filter('state', 'notEquals', 'posted'),
  'preset=posted',
  'group=state',
  `group=state&open=${token(['posted'])}`,
]

const MOVES = [
  ...DOCUMENTS,
  'sort=name:asc',
  'sort=name:desc&page=2',
  'sort=amountTotal:desc',
  'sort=amountTotal:asc&page=2',
  'sort=accountingDate:asc&sort=amountTotal:desc',
  'sort=accountingDate:desc&sort=amountTotal:asc&page=3',
  'sort=amountTotal:desc&sort=accountingDate:desc',
  'sort=amountTotal:desc&sort=accountingDate:desc&page=2',
  q('ref-1'),
  filter('ref', 'isSet'),
  filter('ref', 'isNotSet'),
  filter('ref', 'notContains', '1'),
  filter('ref', 'notEquals', 'REF-2'),
  filter('amountTotal', 'lte', 7_000),
  'preset=draft&preset=posted&preset=not_paid',
  'group=paymentState',
  `group=state&group=paymentState&open=${token(['posted'])}&open=${token(['posted', 'paid'])}`,
]

const CASES: Record<string, string[]> = {
  rfqs: [
    ...ORDERS,
    'preset=draft',
    'preset=draft&preset=to-approve',
    'group=state',
    `group=state&open=${token(['draft'])}`,
    filter('state', 'in', ['draft', 'sent']),
  ],
  orders: [
    ...ORDERS,
    'preset=to-invoice',
    'group=invoiceStatus',
    `group=invoiceStatus&open=${token(['no'])}`,
    `group=invoiceStatus&open=${token(['no'])}&groupPage=${encodeURIComponent('["no"]:2')}`,
    filter('invoiceStatus', 'notEquals', 'no'),
  ],
  invoices: [...MOVES, 'preset=out_refund', 'group=moveType'],
  bills: [...MOVES, 'preset=in_refund', 'group=moveType'],
  payments: [
    ...DOCUMENTS,
    'sort=amount:asc',
    'sort=accountingDate:asc&sort=amount:desc',
    'sort=amount:desc&sort=accountingDate:asc&page=2',
    q('thu tiền'),
    q('bank-1'),
    filter('amount', 'gt', 50_000),
    'preset=inbound&preset=customer',
    'partnerId=partner-000007',
    'partnerId=nobody',
    'group=paymentType',
    `group=partnerType&group=state&open=${token(['customer'])}&open=${token(['customer', 'paid'])}`,
  ],
}

/** What the line under the table counts after the total, in its order. */
const INVOICE_TOTALS: [string, string][] = [
  ['state', 'draft'],
  ['state', 'posted'],
  ['paymentState', 'not_paid'],
]
const TOTALS: Record<string, [string, string][]> = {
  invoices: INVOICE_TOTALS,
  bills: INVOICE_TOTALS,
  payments: [
    ['paymentType', 'inbound'],
    ['paymentType', 'outbound'],
  ],
}

test('each list reads from the database what narrowing the whole collection in memory gave', async (t) => {
  const app = await boot(t)
  const partners = (await app.client.call<AnyRow[]>('partner.listPartners', {})).value
  const names = new Map(partners.map((partner) => [partner.id, partner.name]))
  for (const [key, { path, spec, read, args }] of Object.entries(LISTS)) {
    const collection = (await app.client.call<AnyRow[]>(read, args)).value.map((row) => ({
      ...row,
      partnerName: names.get(row.partnerId),
    })) as AnyRow[]
    assert.ok(collection.length >= 100, `${key} holds ${collection.length}`)
    const totals = TOTALS[key]
    if (totals)
      await t.test(`${key} counts the whole collection under the table`, async () => {
        const { summary } = await readList(app.client, `${path}?${q('nguyễn')}`)
        const counts = [...summary!.matchAll(/: (\d+)/gu)].map((match) => Number(match[1]))
        assert.deepEqual(counts.slice(0, totals.length + 1), [
          collection.length,
          ...totals.map(([field, value]) => collection.filter((row) => row[field] === value).length),
        ])
      })
    for (const query of CASES[key]!)
      await t.test(`${key} ?${query}`, async () => {
        const href = `${path}?${query}`
        const partner = new URL(href, 'http://ket.local').searchParams.get('partnerId')
        const rows = partner ? collection.filter((row) => row.partnerId === partner) : collection
        const answer = await readList(app.client, href)
        // Groups come fifty at a time; in memory every group came at once.
        for (let next = answer.groupPager?.next; next; ) {
          const more = await readList(app.client, next)
          answer.groups!.push(...more.groups!)
          next = more.groupPager?.next
        }
        assert.deepEqual(seen(answer), seen(await inMemory(rows, spec, href)))
      })
  }
})

test('the database orders and pages a list, however few documents it is narrowed to', async (t) => {
  const app = await boot(t)
  const PAGE = 30
  const models: Record<string, string> = {
    rfqs: 'purchase.Order',
    orders: 'purchase.Order',
    invoices: 'account.Move',
    bills: 'account.Move',
    payments: 'account.Payment',
  }
  const byDay = ['', 'page=2', 'sort=accountingDate:desc&page=2', 'preset=posted&page=2']
  const queries: Record<string, string[]> = {
    rfqs: ['preset=draft&sort=amountTotal:asc&page=2', 'sort=dateOrder:asc&page=2'],
    orders: ['preset=to-invoice&sort=amountTotal:desc&page=2', filter('partnerName', 'contains', 'n')],
    invoices: [...byDay, 'preset=posted&sort=amountTotal:asc&page=2'],
    bills: [...byDay, 'preset=posted&sort=amountTotal:asc&page=2'],
    payments: [...byDay, 'sort=amount:asc&page=2', filter('accountingDate', 'gte', '2026-03-01')],
  }
  for (const [key, list] of Object.entries(queries))
    for (const query of list)
      await t.test(`${key} ?${query}`, async () => {
        statements.length = 0
        const { total } = await readList(app.client, `${LISTS[key]!.path}?${query}`)
        assert.ok(total > PAGE, `${total} documents fit one page`)
        const reads = statements.filter(
          ({ sql }) => sql.includes(`FROM "${tableNameFor(models[key]!)}"`) && !sql.includes('GROUP BY'),
        )
        assert.ok(reads.length)
        assert.deepEqual(
          reads.filter(({ rows }) => rows > PAGE).map(({ sql, rows }) => `${rows} rows: ${sql}`),
          [],
        )
      })
})

const idsOf = (answer: RowListAnswer) => answer.rows.map((row) => String(row.id))

/** Every row of a list, page after page. */
const everyRow = async (app: App, href: string) => {
  const ids: string[] = []
  let next: string | null = href
  while (next) {
    const answer: RowListAnswer = await readList(app.client, next)
    ids.push(...idsOf(answer))
    next = answer.next
  }
  return ids
}

test('cancelled orders show under their own filter, open from it, and stay out of the default list', async (t) => {
  const app = await boot(t)
  const states = new Map(
    (await app.client.call<AnyRow[]>('purchase.listOrders', { limit: 2_000 })).value.map((row) => [
      row.id,
      row.state,
    ]),
  )
  const stored = (state: string) => [...states].filter(([, held]) => held === state).length
  const listed = async (query: string) => {
    const ids = await everyRow(app, `/admin/purchase/orders?${query}`)
    assert.equal(new Set(ids).size, ids.length)
    return { count: ids.length, states: [...new Set(ids.map((id) => states.get(id)))] }
  }
  assert.ok(stored('cancel') > 30)
  assert.deepEqual(await listed(''), { count: stored('purchase'), states: ['purchase'] })
  assert.deepEqual(await listed('preset=cancel'), { count: stored('cancel'), states: ['cancel'] })

  const [cancelled] = (await readList(app.client, '/admin/purchase/orders?preset=cancel')).rows
  const page = await app.client.get(`/admin/purchase/orders/${String(cancelled!.id)}?lang=vi`)
  assert.equal(page.status, 200)
  assert.match(await page.text(), new RegExp(String(cancelled!.name)))

  // Requests keep their own list as it was.
  const requests = await everyRow(app, '/admin/purchase/rfqs')
  assert.ok(requests.every((id) => ['draft', 'sent', 'to approve'].includes(String(states.get(id)))))
})

test('a partner is found without typing accents, and typed accents still narrow', async (t) => {
  const app = await boot(t)
  for (const { path } of Object.values(LISTS)) {
    const total = async (text: string) => (await readList(app.client, `${path}?${q(text)}`)).total
    const [accented, plain, upper] = [await total('nguyễn'), await total('nguyen'), await total('NGUYEN')]
    assert.ok(accented > 0, path)
    assert.ok(plain > accented, `${path}: "nguyen" also finds the plain name`)
    assert.equal(upper, plain)
    assert.equal(await total('do thi'), await total('đỗ thị'))
    assert.ok((await total('do thi')) > 0, path)
    assert.equal(await total('nguyẽn'), 0)
  }
})

test('a list holds the reader company only, and names partners only to who may list them', async (t) => {
  const app = await boot(t)
  for (const { path } of Object.values(LISTS))
    for (const id of await everyRow(app, path)) assert.match(id, /^a-/u)

  const scope = { company: 'b', branches: ['root:b'] }
  const setup = async (name: string, input: Record<string, unknown>) =>
    (await app.fixture.call(name, input, { scope })).value as AnyRow
  await setup('user.createUser', {
    id: 'reader',
    login: 'reader',
    name: 'Reader',
    password: PASSWORD,
    defaultCompanyId: 'b',
  })
  await setup('user.grantCompany', { id: 'reader-b', userId: 'reader', companyId: 'b' })
  const role = await setup('user.applyRoleTemplate', {
    roleId: 'order-reader',
    templateKey: 'test.order-reader',
    expectedRoleRevision: 0,
    expectedAuthorizationRevision: (await setup('user.authorizationState', {})).revision,
    idempotencyKey: 'apply-reader',
  })
  assert.equal(role.ok, true, JSON.stringify(role))
  const assigned = await setup('user.assignScopedRole', {
    id: 'reader-assignment',
    userId: 'reader',
    roleId: 'order-reader',
    scopeKind: 'company',
    companyId: 'b',
    expectedAuthorizationRevision: role.revision,
    idempotencyKey: 'assign-reader',
  })
  assert.equal(assigned.ok, true, JSON.stringify(assigned))
  await app.client.login({ login: 'reader', password: PASSWORD })

  const path = LISTS.orders!.path
  const ids = await everyRow(app, path)
  assert.equal(ids.length, 12)
  for (const id of ids) assert.match(id, /^b-/u)
  assert.equal((await readList(app.client, `${path}?${q('nguyen')}`)).total, 0)
  assert.deepEqual(
    (await readList(app.client, `${path}?group=partnerName`)).groups?.map((group) => [group.id, group.count]),
    [['[null]', 12]],
  )
  // Asked directly, the function keeps the names too: whatever the caller claims, sorts or groups by.
  const direct = async (input: AnyRow) =>
    (await app.client.call<AnyRow>('purchase.listOrders', { states: ['purchase'], ...input })).value
  const page = (await direct({ listState: {} })) as { rows: AnyRow[]; total: number }
  assert.equal(page.total, 12)
  assert.deepEqual(
    page.rows.filter((row) => row.partnerName != null),
    [],
  )
  assert.equal((await direct({ listState: { q: 'nguyen' } })).total, 0)
  const groupBy = [{ key: 'partnerName' }]
  assert.deepEqual(
    ((await direct({ listState: { groupBy }, listMode: 'groups' })) as unknown as { key: unknown[] }[]).map(
      (group) => group.key,
    ),
    [[null]],
  )
  const claimed = await app.client.post(
    '/_ket/fn/purchase.listOrders',
    JSON.stringify({ states: ['purchase'], listState: {}, partnerNames: true }),
    { headers: { 'content-type': 'application/json' } },
  )
  assert.doesNotMatch(await claimed.text(), /Nguy|Minh Long|partnerName"/u)
  const denied = await app.client.post(
    `${LISTS.payments!.path}/read?lang=vi`,
    JSON.stringify({ href: LISTS.payments!.path }),
    { headers: { 'content-type': 'application/json' } },
  )
  assert.equal(denied.status, 403)
})
