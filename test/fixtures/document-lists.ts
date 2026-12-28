// Purchase orders, invoices and payments in bulk, written straight to their tables: what the lists that
// filter in the database are compared, paged and timed on. Every value is made from the row's number.
import type { Adapter, Row } from '@faifoapp/ketjs'
import { tableNameFor } from '@faifoapp/ketjs'
import { seedAccountingTestFixture } from '../accounting-test-fixture.ts'

export const PASSWORD = 'correct horse'

type App = {
  fixture: {
    call: (name: string, input: Record<string, unknown>, options: { scope: Scope }) => Promise<unknown>
    withTenant: <T>(tenant: string, work: (tenant: { adapter: Adapter }) => Promise<T>) => Promise<T>
  }
}
type Scope = { company: string; branches: string[] | null }

const pick = <T>(values: readonly T[], index: number): T => values[index % values.length]!
const padded = (index: number) => String(index).padStart(6, '0')
/** A calendar day in 2026, spread over the year; three documents share one. */
const dayOf = (index: number) =>
  new Date(Date.UTC(2026, 0, 1 + ((Math.floor(index / 3) * 37) % 340))).toISOString().slice(0, 10)
/** An hour of that day; the late ones already belong to the next day in Vietnam. */
const instantOf = (index: number) =>
  `${dayOf(index)}T${pick(['01', '09', '16', '19', '23'], index)}:30:00.000Z`

/** A document's number; one in six was numbered before, or after, the usual six digits. */
const numbered = (index: number) =>
  index % 6 === 4 ? String(9_000 + index) : index % 6 === 5 ? String(1_000_000 + index) : padded(index)

const NAMES = [
  'Nguyễn Văn An',
  'Công ty Ánh Dương',
  'Đỗ Thị Bình',
  'Minh Long',
  'minh long',
  'Xưởng Gỗ Đông Á',
  'Nguyen Plain',
  'Văn phòng phẩm 10% & Co_op',
]

export const partnerName = (index: number) =>
  index < NAMES.length ? NAMES[index]! : `${pick(NAMES, index)} ${padded(index)}`

/** Writes rows of one shape in batches, as many as one statement may bind. */
export const insertRows = async (adapter: Adapter, model: string, rows: readonly Row[]) => {
  if (!rows.length) return
  const columns = Object.keys(rows[0]!)
  const size = Math.floor(20_000 / columns.length)
  const target = `${adapter.quoteIdent(tableNameFor(model))} (${columns.map((key) => adapter.quoteIdent(key)).join(', ')})`
  const numbered = adapter.name === 'postgres'
  const holders = (row: number) =>
    `(${columns.map((_, column) => (numbered ? `$${row * columns.length + column + 1}` : '?')).join(', ')})`
  for (let offset = 0; offset < rows.length; offset += size) {
    const batch = rows.slice(offset, offset + size)
    await adapter.run(
      `INSERT INTO ${target} VALUES ${batch.map((_, row) => holders(row)).join(', ')}`,
      batch.flatMap((row) => columns.map((key) => row[key])),
    )
  }
}

export type DocumentSizes = {
  partners: number
  orders: number
  invoices: number
  bills: number
  payments: number
}

/** What one company's documents need before any is written, and an administrator who reads them. */
export const seedCompany = async (app: App, company: string) => {
  const scope: Scope = { company, branches: null }
  const call = (name: string, input: Record<string, unknown>) => app.fixture.call(name, input, { scope })
  await call('partner.savePartner', { id: `${company}-party`, kind: 'company', name: `Company ${company}` })
  await call('company.saveCompany', {
    id: company,
    code: company,
    partnerId: `${company}-party`,
    currency: 'VND',
  })
  await call('stock.saveLocation', { id: `${company}-supplier`, name: 'Supplier', usage: 'supplier' })
  await call('stock.saveLocation', { id: `${company}-stock`, name: 'Stock', usage: 'internal' })
  await call('stock.savePickingType', {
    id: `${company}-receipt`,
    name: 'Receipt',
    code: 'incoming',
    defaultLocationSrcId: `${company}-supplier`,
    defaultLocationDestId: `${company}-stock`,
  })
}

export const seedAdministrator = async (app: App, companies: readonly string[]) => {
  const scope: Scope = { company: companies[0]!, branches: null }
  await seedAccountingTestFixture((name, input) => app.fixture.call(name, input, { scope }))
  await app.fixture.call(
    'user.createUser',
    {
      id: 'admin',
      login: 'admin',
      password: PASSWORD,
      name: 'Administrator',
      defaultCompanyId: companies[0],
      superuser: true,
    },
    { scope },
  )
  for (const companyId of companies)
    await app.fixture.call(
      'user.grantCompany',
      { id: `admin:${companyId}`, userId: 'admin', companyId },
      { scope },
    )
}

/** Partners named by number, two sharing a name, and one in nine archived. */
export const seedPartners = (app: App, count: number) =>
  app.fixture.withTenant('', async ({ adapter }) => {
    await insertRows(
      adapter,
      'partner.Partner',
      Array.from({ length: count }, (_, index) => ({
        id: `partner-${padded(index)}`,
        kind: 'company',
        name: index === 9 ? 'Minh Long' : partnerName(index),
        active: index % 9 !== 8,
      })),
    )
  })

export const seedDocuments = (app: App, company: string, sizes: DocumentSizes) =>
  app.fixture.withTenant('', async ({ adapter }) => {
    // Shifts every eight rows, so no name keeps to the states that repeat with it.
    const partnerOf = (index: number) =>
      `partner-${padded((index * 7 + Math.floor(index / 8)) % sizes.partners)}`
    const amountOf = (
      index: number, // Every fifth document has one of two amounts, so a sort by amount meets ties.
    ) =>
      index % 5 === 0
        ? pick(['1500000', '8950000'], index / 5)
        : String(((index * 7919) % 900) * pick([1, 100, 10_000], index))
    await insertRows(
      adapter,
      'purchase.Order',
      Array.from({ length: sizes.orders }, (_, index) => ({
        id: `${company}-order-${padded(index)}`,
        companyId: company,
        name: `PO/${numbered(index)}`,
        partnerId: partnerOf(index),
        partnerRef: '',
        state: pick(
          ['purchase', 'purchase', 'draft', 'purchase', 'sent', 'purchase', 'to approve', 'cancel'],
          index,
        ),
        locked: false,
        dateOrder: instantOf(index),
        datePlanned: instantOf(index),
        pickingTypeId: `${company}-receipt`,
        currency: 'VND',
        invoiceStatus: pick(['no', 'to invoice', 'invoiced'], index),
        amountUntaxed: amountOf(index),
        amountTax: '0',
        amountTotal: amountOf(index),
      })),
    )
    const move = (kind: 'invoice' | 'bill', types: readonly string[]) => (_: unknown, index: number) => ({
      id: `${company}-${kind}-${padded(index)}`,
      companyId: company,
      name: `${index % 11 === 0 ? 'Draft ' : ''}${kind === 'invoice' ? 'SAL' : 'PUR'}/${numbered(index)}`,
      ref: pick([null, '', `REF-${index}`, 'Theo hợp đồng'], index),
      date: instantOf(index),
      // Written before the day was stored: its instant tells the day.
      accountingDate: index % 13 === 5 ? null : dayOf(index),
      moveType: pick(types, index),
      state: pick(['draft', 'posted', 'posted', 'cancel', 'posted'], index),
      journalId: kind === 'invoice' ? 'core-sales' : 'core-purchases',
      partnerId: index % 17 === 3 ? null : partnerOf(index),
      paymentState: pick(['not_paid', 'paid', 'partial', 'reversed', 'not_paid', 'paid'], index),
      currency: 'VND',
      amountUntaxed: amountOf(index),
      amountTax: '0',
      amountTotal: amountOf(index),
    })
    const invoices = Array.from(
      { length: sizes.invoices },
      move('invoice', ['out_invoice', 'out_invoice', 'out_refund', 'out_receipt']),
    )
    const bills = Array.from(
      { length: sizes.bills },
      move('bill', ['in_invoice', 'in_refund', 'in_invoice', 'in_receipt']),
    )
    await insertRows(adapter, 'account.Move', [...invoices, ...bills])
    await insertRows(
      adapter,
      'account.Payment',
      Array.from({ length: sizes.payments }, (_, index) => ({
        id: `${company}-payment-${padded(index)}`,
        companyId: company,
        name: `PAY/${padded(index)}`,
        paymentType: pick(['inbound', 'outbound', 'inbound'], index),
        partnerType: pick(['customer', 'supplier'], index),
        partnerId: index % 17 === 3 ? null : partnerOf(index),
        journalId: 'core-bank-journal',
        destinationAccountId: 'core-receivable',
        amount: amountOf(index),
        date: instantOf(index),
        accountingDate: index % 19 === 5 ? null : dayOf(index),
        memo: pick([null, 'Thu tiền hàng', `memo ${index}`], index),
        paymentReference: pick([null, `BANK-${index}`], index),
        state: pick(['in_process', 'posted', 'paid', 'reversed'], index),
        currency: 'VND',
      })),
    )
  })
