// How long the purchase, invoice, bill and payment lists take to answer, how many statements they run
// and how many rows those read. Runs on SQLite, or on PostgreSQL when KET_COMMERCE_PG names a server.
//
//   node .build/bench/document-lists.bench.js
//   DOCUMENTS=50000 PARTNERS=70000 SAMPLES=3 KET_COMMERCE_PG=postgres://… node .build/bench/document-lists.bench.js
//   ONLY='q=|^/admin/purchase/orders\\?$' … times the matching lists; STATEMENTS=1 … also prints what each statement took
import { defineDeployment } from '@faifoapp/ketjs'
import { openStore } from '../apps/faifosuite/config.ts'
import { createCommerceDeployment } from '../packages/faifosuite/src/deployment.ts'
import { createCommerceTestDeployment } from '../test/commerce-test-deployment.ts'
import {
  PASSWORD,
  seedAdministrator,
  seedCompany,
  seedDocuments,
  seedPartners,
} from '../test/fixtures/document-lists.ts'
import { readList } from '../test/helpers/document-list.ts'
import { observed } from '../test/helpers/observed-adapter.ts'

const documents = Number(process.env.DOCUMENTS ?? 5_000)
const partners = Number(process.env.PARTNERS ?? 2_000)
const samples = Number(process.env.SAMPLES ?? 7)
const only = new RegExp(process.env.ONLY ?? '')
const read = { statements: 0, rows: 0, log: [] as string[] }

const deployment = defineDeployment({
  ...createCommerceDeployment(async (config) =>
    observed(await openStore(config), ({ sql, bound, rows, ms }) => {
      if (process.env.STATEMENTS)
        read.log.push(
          `${ms.toFixed(1)} ms, ${rows} rows, ${bound} bound: ${sql.replace(/(\$\d+, ){3,}/gu, '…').slice(0, 400)}`,
        )
      read.statements += 1
      read.rows += rows
    }),
  ),
  name: 'document_lists_bench',
})
const app = await createCommerceTestDeployment(deployment, { worker: false })
try {
  await seedCompany(app, 'a')
  await seedAdministrator(app, ['a'])
  await seedPartners(app, partners)
  await seedDocuments(app, 'a', {
    partners,
    orders: documents,
    invoices: documents,
    bills: documents,
    payments: documents,
  })
  await app.client.login({ login: 'admin', password: PASSWORD })

  const typed = `q=${encodeURIComponent('nguyễn')}`
  const cases: [string, string][] = [
    ['/admin/purchase/orders', ''],
    ['/admin/purchase/orders', typed],
    ['/admin/purchase/orders', 'preset=to-invoice&sort=amountTotal:desc&page=5'],
    ['/admin/purchase/orders', 'sort=name:asc'],
    ['/admin/purchase/orders', 'q=a'],
    ['/admin/purchase/orders', 'group=partnerName'],
    ['/admin/purchase/orders', 'group=dateOrder:month'],
    ['/admin/purchase/rfqs', ''],
    ['/admin/purchase/rfqs', typed],
    ['/admin/purchase/rfqs', 'q=a'],
    ['/admin/accounting/customer-invoices', 'sort=name:asc'],
    ['/admin/accounting/vendor-bills', 'sort=name:asc'],
    ...['customer-invoices', 'vendor-bills', 'payments'].flatMap((list): [string, string][] => [
      [`/admin/accounting/${list}`, ''],
      [`/admin/accounting/${list}`, typed],
      [`/admin/accounting/${list}`, 'q=a'],
      [`/admin/accounting/${list}`, 'preset=posted&page=5'],
      [`/admin/accounting/${list}`, 'group=state'],
      [`/admin/accounting/${list}`, 'sort=accountingDate:desc&page=5'],
    ]),
  ]
  const results = []
  for (const [path, query] of cases) {
    const href = `${path}?${query}`
    if (!only.test(href)) continue
    const first = await readList(app.client, href)
    const times: number[] = []
    Object.assign(read, { statements: 0, rows: 0, log: [] })
    for (let sample = 0; sample < samples; sample += 1) {
      const started = performance.now()
      await readList(app.client, href)
      times.push(performance.now() - started)
      if (sample === samples - 1 && read.log.length)
        console.log([`${href}:`, ...read.log.slice(-read.statements / samples)].join('\n  '))
    }
    times.sort((left, right) => left - right)
    results.push({
      list: path.split('/').at(-1),
      query: decodeURIComponent(query) || '(none)',
      total: first.total,
      medianMs: Number(times[Math.floor(samples / 2)]!.toFixed(1)),
      maxMs: Number(times.at(-1)!.toFixed(1)),
      statements: read.statements / samples,
      rowsRead: read.rows / samples,
    })
  }
  console.log(
    `${process.env.KET_COMMERCE_PG ? 'PostgreSQL' : 'SQLite'}, ${documents} documents per list, ${partners} partners`,
  )
  console.table(results)
} finally {
  await app.close()
}
