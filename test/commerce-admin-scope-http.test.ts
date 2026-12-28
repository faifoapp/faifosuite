// The admin and staff pages of a reader who works in two companies. The session decides whose data a request
// reads and writes; the address carries the company and branch it was opened in. So every address a page
// hands out keeps both, and what is written or downloaded there belongs to the company on screen.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'

const PASSWORD = 'correct horse'
const COMPANIES = ['north', 'south'] as const
type Company = (typeof COMPANIES)[number]
/** The month each company works in: a period is one month across the whole database today. */
const WEEK = { north: '2026-07-06', south: '2026-08-03' } as const
const WORKER = { north: ['NV-BAC', 'Nguyễn Minh Anh'], south: ['NV-NAM', 'Lê Thu Hà'] } as const
const scopeOf = (company: Company) => ({
  company,
  branch: `root:${company}`,
  branches: [`root:${company}`],
})
const FORM = { 'content-type': 'application/x-www-form-urlencoded' }
/** The scope as an address names it. */
const at = (company: Company) => `lang=vi&company=${company}&branch=root%3A${company}`

const boot = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const fixture = async (company: Company, name: string, input: Record<string, unknown>, actor?: string) => {
    const { value } = await app.fixture.call<Row>(name, input, { scope: scopeOf(company), actor })
    assert.notEqual(value?.ok, false, `${name}: ${JSON.stringify(value)}`)
    return value
  }
  for (const company of COMPANIES) {
    await fixture(company, 'partner.savePartner', { id: `${company}-party`, kind: 'company', name: company })
    await fixture(company, 'company.saveCompany', {
      id: company,
      code: company.toUpperCase(),
      partnerId: `${company}-party`,
      currency: 'VND',
    })
  }
  for (const id of ['admin', 'author']) {
    await fixture('north', 'partner.savePartner', { id: `${id}-party`, kind: 'person', name: id })
    await fixture('north', 'user.createUser', {
      id,
      login: id,
      partnerId: `${id}-party`,
      password: PASSWORD,
      name: id,
      defaultCompanyId: 'north',
      defaultBranchId: 'root:north',
      superuser: true,
    })
    for (const company of COMPANIES)
      await fixture(company, 'user.grantCompany', {
        id: `${id}:${company}`,
        userId: id,
        companyId: company,
      })
  }
  await app.client.login({ login: 'admin', password: PASSWORD })
  const page = async (path: string) => {
    const response = await app.client.get(path, { headers: { 'x-faifosuite-page': 'data-v1' } })
    assert.equal(response.status, 200, `${path}: ${response.status}`)
    return ((await response.json()) as { data: Record<string, any> }).data
  }
  /** Work in another company, as the context page of the shell does. */
  const work = async (company: Company) => {
    const branch = `root:${company}`
    const switched = await app.client.post(
      '/admin/context',
      new URLSearchParams({
        action: 'save',
        companyId: company,
        branchId: branch,
        [`branch.${branch}`]: '1',
      }),
      { headers: FORM, redirect: 'manual' },
    )
    assert.equal(switched.status, 303, await switched.text())
  }
  return { app, fixture, page, work }
}

/** An address says the scope of the page it was read from. */
const keepsScope = (href: string, company: Company, what: string) => {
  const { searchParams } = new URL(href, 'http://ket.local')
  assert.deepEqual(
    ['lang', 'company', 'branch'].map((key) => searchParams.get(key)),
    ['vi', company, `root:${company}`],
    `${what}: ${href}`,
  )
}

test('admin scope: every list reads its rows in the company the page shows', async (t) => {
  const { app, page, work } = await boot(t)
  await work('south')
  for (const path of [
    '/admin/hr',
    '/admin/hr/leaves',
    '/admin/oauth/providers',
    '/admin/oauth/identities',
    '/admin/roles',
    '/admin/access-policies',
    '/admin/inbox',
    '/admin/activities',
    '/admin/outbox',
  ]) {
    const { list } = await page(`${path}?${at('south')}`)
    keepsScope(list.read, 'south', path)
    const read = await app.client.post(list.read, JSON.stringify({ href: list.href }), {
      headers: { 'content-type': 'application/json' },
    })
    assert.equal(read.status, 200, list.read)
  }
})

test('admin scope: a kiosk is issued in the branch the page shows', async (t) => {
  const { app, page, work } = await boot(t)
  await work('south')
  const hub = await page(`/admin/attendance/credentials?${at('south')}`)
  const kiosk = hub.actions.find((action: Row) => action.issue === 'kiosk')
  const { form, closeHref } = await page(kiosk.href)
  keepsScope(form.action, 'south', 'the form')
  keepsScope(closeHref, 'south', 'the way back')

  const issued = await app.client.post(
    form.action,
    new URLSearchParams({ action: 'kiosk', name: 'Cổng Nam', requestKey: form.values.requestKey }),
    { headers: FORM, redirect: 'manual' },
  )
  assert.equal(issued.status, 200)
  await app.fixture.withTenant('', async ({ adapter }) => {
    const kiosks = await adapter.all('SELECT "companyId", "branchId" FROM attendance_kiosk')
    assert.deepEqual(
      kiosks.map((row) => ({ ...row })),
      [{ companyId: 'south', branchId: 'root:south' }],
    )
  })
})

test('admin scope: the downloaded sheet is the one on screen', async (t) => {
  const { app, fixture, page, work } = await boot(t)
  for (const company of COMPANIES) {
    const [code, name] = WORKER[company]
    const branch = `root:${company}`
    await fixture(company, 'partner.savePartner', { id: `${company}-worker`, kind: 'person', name })
    await fixture(company, 'hr.employee.save', {
      id: `${company}-employee`,
      code,
      partnerId: `${company}-worker`,
      homeBranchId: branch,
      timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2026-01-01',
    })
    const own = (name: string, input: Record<string, unknown>) => fixture(company, name, input, 'admin')
    await own('hr.shiftTemplate.save', {
      id: `${company}-day`,
      code: 'DAY',
      name: 'Day',
      branchId: branch,
      startTime: '08:00',
      endTime: '17:00',
      breakMinutes: 60,
      timezone: 'Asia/Ho_Chi_Minh',
    })
    await own('hr.rotation.save', {
      id: `${company}-weekly`,
      name: 'Weekly',
      cycleWeeks: 1,
      slots: [{ weekIndex: 0, weekday: 1, shiftTemplateId: `${company}-day` }],
    })
    await own('hr.rotation.assign', {
      id: `${company}-rotation`,
      employeeId: `${company}-employee`,
      rotationId: `${company}-weekly`,
      branchId: branch,
      anchorDate: WEEK[company],
      effectiveFrom: WEEK[company],
    })
    await own('hr.roster.generate', { branchId: branch, weekStart: WEEK[company] })
    await own('hr.roster.managePublish', { id: `${branch}:${WEEK[company]}`, version: 1 })
  }

  for (const company of COMPANIES) {
    const date = WEEK[company]
    const month = date.slice(0, 7)
    await work(company)
    const { panel } = await page(`/admin/attendance?month=${month}&${at(company)}`)
    const sheet = panel.envelope.data
    const [code, name] = WORKER[company]
    assert.deepEqual(
      sheet.entries.map((row: Row) => row.employee),
      [`${code} · ${name}`],
    )
    keepsScope(sheet.exportHref, company, 'the download')
    const download = await app.client.get(sheet.exportHref)
    assert.equal(download.status, 200)
    assert.match(download.headers.get('content-disposition') ?? '', new RegExp(`attendance-${month}\\.csv`))
    const [, ...rows] = (await download.text()).trim().split('\n')
    assert.deepEqual(
      rows.map((row) => row.replaceAll('"', '').split(',').slice(0, 4)),
      [[code, name, date, '480']],
    )
  }
  const { panel } = await page(`/admin/attendance?month=2026-06&${at('south')}`)
  const june = await (await app.client.get(panel.envelope.data.exportHref)).text()
  assert.equal(june.trim().split('\n').length, 1, 'another month holds its headings only')
})

test('admin scope: marking all as read leaves the other company alone', async (t) => {
  const { app, fixture, page, work } = await boot(t)
  const note = (company: Company) =>
    fixture(
      company,
      'partner_mail_backend.post',
      { id: `${company}-note`, targetId: `${company}-customer`, kind: 'note', body: company },
      'author',
    )
  for (const company of COMPANIES) {
    const customer = `${company}-customer`
    await fixture(company, 'partner.savePartner', { id: customer, kind: 'person', name: customer })
    await fixture(company, 'partner_mail_backend.follow', { targetId: customer }, 'admin')
    await note(company)
  }
  const unread = async (company: Company) => {
    await work(company)
    return (await page(`/admin/inbox?${at(company)}`)).list.initial.counts.unread
  }
  assert.deepEqual([await unread('north'), await unread('south')], [1, 1])
  const marked = await app.client.post(
    `/_ket/fn/mail.markAllInboxRead?${at('south')}`,
    JSON.stringify({ readAt: new Date().toISOString() }),
    { headers: { 'content-type': 'application/json' } },
  )
  assert.equal(marked.status, 200)
  assert.deepEqual([await unread('south'), await unread('north')], [0, 1])
})
