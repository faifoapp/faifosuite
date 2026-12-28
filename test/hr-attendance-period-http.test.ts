import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import type { PeriodData } from '../packages/faifosuite/src/modules/attendance_backend/screens/period/types.ts'

type SheetPage = {
  month: string
  error: string | null
  scope: Record<string, string>
  panel: { id: string; envelope: { data: PeriodData; messages: Record<string, string> } } | null
}

async function bootPeriod(t: TestContext) {
  const e2e = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => e2e.close())
  const scope = { company: 'default', branch: 'root:default', branches: ['root:default'] }
  const fixture = async (name: string, input: Record<string, unknown>, actor?: string) =>
    (await e2e.fixture.call<Row>(name, input, { scope, actor })).value

  await fixture('partner.savePartner', { id: 'default-party', kind: 'company', name: 'Két Việt' })
  await fixture('company.saveCompany', {
    id: 'default',
    code: 'KET',
    partnerId: 'default-party',
    currency: 'VND',
  })
  await fixture('user.createUser', {
    id: 'admin',
    login: 'admin',
    password: 'correct horse',
    name: 'Administrator',
    defaultCompanyId: 'default',
    defaultBranchId: 'root:default',
    superuser: true,
  })
  await fixture('user.grantCompany', { id: 'admin:default', userId: 'admin', companyId: 'default' })
  await e2e.client.login({ login: 'admin', password: 'correct horse' })
  return { e2e, fixture }
}

const form = (values: Record<string, string>) => new URLSearchParams(values)
const path = '/admin/attendance?month=2026-07&lang=en'
const postOptions = {
  headers: { 'content-type': 'application/x-www-form-urlencoded' },
  redirect: 'manual' as const,
}

/** The page as the client router reads it. */
const readPage = async (e2e: Awaited<ReturnType<typeof bootPeriod>>['e2e'], address: string) => {
  const response = await e2e.client.get(address, { headers: { 'x-faifosuite-page': 'data-v1' } })
  assert.equal(response.status, 200)
  return (await response.json()) as { data: SheetPage }
}

test('attendance period HTTP uses policy-local month and retains invalid submitted month', async (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: new Date('2026-08-01T00:30:00.000Z') })
  const { e2e, fixture } = await bootPeriod(t)
  await fixture(
    'attendance.policy.save',
    {
      timezone: 'America/Los_Angeles',
      lateGraceMinutes: 5,
      earlyGraceMinutes: 5,
      roundingMinutes: 1,
      overtimeMinimumMinutes: 30,
    },
    'admin',
  )

  const { data } = await readPage(e2e, '/admin/attendance?lang=en')
  assert.equal(data.month, '2026-07')
  assert.equal(data.panel!.id, '2026-07')
  assert.equal(data.panel!.envelope.data.timezone, 'America/Los_Angeles')
  assert.deepEqual(data.scope, { lang: 'en' })
  const html = await (await e2e.client.get('/admin/attendance?lang=en')).text()
  assert.match(html, /name="month"[^>]*value="2026-07"/)
  assert.match(html, /action="\/admin\/attendance"/)
  assert.match(html, /data-island="attendance\.period-panel"/)

  // A month that is not one keeps what was asked, says why, and opens no period.
  const wrong = (await readPage(e2e, '/admin/attendance?month=2026-13&lang=en')).data
  assert.deepEqual([wrong.month, wrong.error, wrong.panel], ['2026-13', 'The month must use YYYY-MM.', null])
  assert.equal((await e2e.client.get('/admin/attendance/periods/2026-13/context')).status, 404)

  const invalid = await e2e.client.post(
    '/admin/attendance?lang=en',
    form({ action: 'close', month: '2026-13', expectedVersion: '1' }),
    postOptions,
  )
  assert.equal(invalid.status, 422)
  assert.equal(await invalid.text(), 'month: The month must use YYYY-MM.')
})

test('attendance sheet: names, minutes, order and what the viewer may do', async (t) => {
  const { e2e, fixture } = await bootPeriod(t)
  for (const [id, name] of [
    ['minh', 'Nguyễn Minh Anh'],
    ['ha', 'Lê Thu Hà'],
  ] as const) {
    await fixture('partner.savePartner', { id: `${id}-party`, kind: 'person', name })
    await fixture('hr.employee.save', {
      id,
      code: `NV-${id}`,
      partnerId: `${id}-party`,
      homeBranchId: 'root:default',
      timezone: 'Asia/Ho_Chi_Minh',
      startDate: '2026-01-01',
    })
  }
  await fixture(
    'hr.shiftTemplate.save',
    {
      id: 'day',
      code: 'DAY',
      name: 'Day',
      branchId: 'root:default',
      startTime: '08:00',
      endTime: '17:00',
      breakMinutes: 60,
      timezone: 'Asia/Ho_Chi_Minh',
    },
    'admin',
  )
  const slots = [1, 2].map((weekday) => ({ weekIndex: 0, weekday, shiftTemplateId: 'day' }))
  await fixture('hr.rotation.save', { id: 'weekly', name: 'Weekly', cycleWeeks: 1, slots }, 'admin')
  for (const id of ['minh', 'ha'])
    await fixture(
      'hr.rotation.assign',
      {
        id: `${id}-rotation`,
        employeeId: id,
        rotationId: 'weekly',
        branchId: 'root:default',
        anchorDate: '2026-07-06',
        effectiveFrom: '2026-07-06',
      },
      'admin',
    )
  await fixture('hr.roster.generate', { branchId: 'root:default', weekStart: '2026-07-06' }, 'admin')
  await fixture('hr.roster.managePublish', { id: 'root:default:2026-07-06', version: 1 }, 'admin')

  const { data: sheet, messages } = (await readPage(e2e, path)).data.panel!.envelope
  assert.deepEqual(
    sheet.entries.map((row) => [row.employee, row.date, row.planned, row.worked, row.exception]),
    [
      ['NV-HA · Lê Thu Hà', 'Mon, 07/06', 480, 0, 'missing_attendance'],
      ['NV-MINH · Nguyễn Minh Anh', 'Mon, 07/06', 480, 0, 'missing_attendance'],
      ['NV-HA · Lê Thu Hà', 'Tue, 07/07', 480, 0, 'missing_attendance'],
      ['NV-MINH · Nguyễn Minh Anh', 'Tue, 07/07', 480, 0, 'missing_attendance'],
    ],
  )
  assert.equal(sheet.exportHref, '/admin/attendance/export/2026-07?lang=en')
  assert.deepEqual(sheet.permissions, { close: true, reopen: false })
  assert.equal(messages['attendance_backend.exception.missing_attendance'], 'Missing attendance')

  const refused = await e2e.client.post(path, form({ action: 'close', month: '2026-07' }), postOptions)
  assert.equal(refused.status, 422)
  assert.match(await refused.text(), /Attendance exceptions must be resolved before closing\./)

  await e2e.fixture.call(
    'user.createUser',
    {
      id: 'clerk',
      login: 'clerk',
      password: 'correct horse',
      name: 'Clerk',
      defaultCompanyId: 'default',
      defaultBranchId: 'root:default',
    },
    { scope: { company: 'default', branch: 'root:default', branches: ['root:default'] } },
  )
  await fixture('user.grantCompany', { id: 'clerk:default', userId: 'clerk', companyId: 'default' })
  await e2e.client.logout()
  await e2e.client.login({ login: 'clerk', password: 'correct horse' })
  for (const address of [
    path,
    '/admin/attendance/periods/2026-07/context',
    '/admin/attendance/export/2026-07',
    '/admin/attendance/credentials',
  ])
    assert.equal((await e2e.client.get(address)).status, 403, address)
})

test('attendance period HTTP preserves CSRF, action allowlist, CAS and retry idempotency', async (t) => {
  const { e2e, fixture } = await bootPeriod(t)
  await fixture(
    'attendance.policy.save',
    {
      timezone: 'Asia/Ho_Chi_Minh',
      lateGraceMinutes: 5,
      earlyGraceMinutes: 5,
      roundingMinutes: 1,
      overtimeMinimumMinutes: 30,
    },
    'admin',
  )
  await fixture('attendance.period.report', { month: '2026-07' }, 'admin')

  const refused = await e2e.client.post(
    path,
    form({ action: 'close', month: '2026-07', expectedVersion: '1' }),
    {
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'https://cross-site.example',
      },
      redirect: 'manual',
    },
  )
  assert.equal(refused.status, 403)
  let period = (await fixture('attendance.period.report', { month: '2026-07' }, 'admin')) as Row
  assert.equal(period.state, 'open')
  assert.equal(period.version, 1)

  const unknown = await e2e.client.post(
    path,
    form({ action: 'typo', month: '2026-07', expectedVersion: '1' }),
    postOptions,
  )
  assert.equal(unknown.status, 400)

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const closed = await e2e.client.post(
      path,
      form({ action: 'close', month: '2026-07', expectedVersion: '1' }),
      postOptions,
    )
    const closedBody = await closed.text()
    assert.equal(closed.status, 303, closedBody)
    assert.equal(closed.headers.get('location'), path)
  }
  period = (await fixture('attendance.period.report', { month: '2026-07' }, 'admin')) as Row
  assert.equal(period.state, 'locked')
  assert.equal(period.version, 2, 'close retry must not increment the version twice')

  for (let attempt = 0; attempt < 2; attempt += 1) {
    const reopened = await e2e.client.post(
      path,
      form({ action: 'reopen', month: '2026-07', expectedVersion: '2' }),
      postOptions,
    )
    assert.equal(reopened.status, 303)
    assert.equal(reopened.headers.get('location'), path)
  }
  period = (await fixture('attendance.period.report', { month: '2026-07' }, 'admin')) as Row
  assert.equal(period.state, 'open')
  assert.equal(period.version, 3, 'reopen retry must not increment the version twice')

  const stale = await e2e.client.post(
    path,
    form({ action: 'close', month: '2026-07', expectedVersion: '1' }),
    postOptions,
  )
  assert.equal(stale.status, 422)
  assert.equal(await stale.text(), 'version: The value is invalid.')
  // The panel reads the current version again, and its words say what a refused version means.
  const current = (await (
    await e2e.client.get('/admin/attendance/periods/2026-07/context?lang=en')
  ).json()) as {
    data: Row
    messages: Record<string, string>
  }
  assert.equal(current.data.version, 3)
  assert.match(current.messages['attendance.error.invalid']!, /period has just changed/)
  period = (await fixture('attendance.period.report', { month: '2026-07' }, 'admin')) as Row
  assert.equal(period.state, 'open')
  assert.equal(period.version, 3)
})
