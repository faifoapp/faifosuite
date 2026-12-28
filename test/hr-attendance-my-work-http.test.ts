import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import type { MyWorkData } from '../packages/faifosuite/src/modules/attendance_backend/screens/my-work/types.ts'

type MinePage = {
  result: string | null
  panel: { dialog: string | null; envelope: { data: MyWorkData } }
}

async function bootMyWork(t: TestContext) {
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
  await fixture('partner.savePartner', {
    id: 'employee-party',
    kind: 'person',
    name: 'Nguyễn Minh Anh',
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
  await fixture('user.createUser', {
    id: 'employee-user',
    login: 'employee',
    password: 'correct horse',
    name: 'Nguyễn Minh Anh',
    defaultCompanyId: 'default',
    defaultBranchId: 'root:default',
  })
  await fixture('user.grantCompany', {
    id: 'employee:default',
    userId: 'employee-user',
    companyId: 'default',
  })
  await fixture('hr.employee.save', {
    id: 'employee-1',
    code: 'NV001',
    partnerId: 'employee-party',
    userId: 'employee-user',
    homeBranchId: 'root:default',
    timezone: 'Asia/Ho_Chi_Minh',
    startDate: '2026-01-01',
  })
  await fixture('hr.leaveType.save', { id: 'annual', code: 'AL', name: 'Phép năm', paid: true })

  const hrPreset = await fixture('user.applyPreset', { module: 'hr', level: 'user' }, 'admin')
  const attendancePreset = await fixture('user.applyPreset', { module: 'attendance', level: 'user' }, 'admin')
  await fixture(
    'user.assignRole',
    { id: 'employee:hr', userId: 'employee-user', roleId: hrPreset.roleId },
    'admin',
  )
  await fixture(
    'user.assignRole',
    { id: 'employee:attendance', userId: 'employee-user', roleId: attendancePreset.roleId },
    'admin',
  )

  const dateFrom = new Date(Date.now() + 10 * 86_400_000).toISOString().slice(0, 10)
  const dateTo = new Date(Date.now() + 11 * 86_400_000).toISOString().slice(0, 10)
  await fixture('hr.leave.manageAllocation', {
    id: `employee-1:annual:${dateFrom.slice(0, 4)}`,
    employeeId: 'employee-1',
    leaveTypeId: 'annual',
    year: Number(dateFrom.slice(0, 4)),
    days: '20',
  })
  await e2e.client.login({ login: 'employee', password: 'correct horse' })
  return { dateFrom, dateTo, e2e, fixture }
}

const form = (values: Record<string, string>) => new URLSearchParams(values)

test('Attendance My Work HTTP: specialized clock and leave modal preserve permissions, locale and retry safety', async (t) => {
  const { dateFrom, dateTo, e2e, fixture } = await bootMyWork(t)

  const mine = async (address = '/my/work?lang=en') => {
    const response = await e2e.client.get(address, { headers: { 'x-faifosuite-page': 'data-v1' } })
    assert.equal(response.status, 200)
    return ((await response.json()) as { data: MinePage }).data
  }
  const initial = await mine()
  assert.equal(initial.result, null)
  assert.deepEqual(initial.panel.envelope.data.profile, {
    name: 'NV001 · Nguyễn Minh Anh',
    branch: 'root:default',
    timezone: 'Asia/Ho_Chi_Minh',
  })
  assert.deepEqual(initial.panel.envelope.data.clock, { on: false, since: null, branch: null })
  assert.deepEqual(initial.panel.envelope.data.permissions, { punch: true, leave: true })
  const html = await (await e2e.client.get('/my/work?lang=en')).text()
  assert.match(html, /My work/)
  assert.match(html, /data-island="attendance\.my-work-panel"/)

  // A saved link to the request form opens its dialog.
  const saved = await e2e.client.get('/my/work?leave=1&lang=en', { redirect: 'manual' })
  assert.equal(saved.status, 303)
  assert.equal(saved.headers.get('location'), '/my/work?dialog=leave&lang=en')
  assert.equal((await mine('/my/work?dialog=leave&lang=en')).panel.dialog, 'leave')

  const unsupported = await e2e.client.request('/my/work?lang=en', { method: 'PUT' })
  assert.equal(unsupported.status, 405)

  const refusedPunch = await e2e.client.post('/my/work?lang=en', form({ action: 'punch', expect: 'in' }), {
    headers: {
      'content-type': 'application/x-www-form-urlencoded',
      origin: 'https://cross-site.example',
    },
    redirect: 'manual',
  })
  assert.equal(refusedPunch.status, 403)
  let clock = (await fixture('attendance.clock.mine', {}, 'employee-user')) as unknown as Row
  assert.equal(clock.onClock, false)

  const checkedIn = await e2e.client.post('/my/work?lang=en', form({ action: 'punch', expect: 'in' }), {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    redirect: 'manual',
  })
  assert.equal(checkedIn.status, 303)
  assert.equal(checkedIn.headers.get('location'), '/my/work?result=in&lang=en')
  clock = (await fixture('attendance.clock.mine', {}, 'employee-user')) as unknown as Row
  assert.equal(clock.onClock, true)

  const retry = await e2e.client.post('/my/work?lang=en', form({ action: 'punch', expect: 'in' }), {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    redirect: 'manual',
  })
  assert.equal(retry.status, 422)
  assert.match(await retry.text(), /already on the clock/)
  const working = (await mine()).panel.envelope.data.clock
  assert.equal(working.on, true)
  assert.ok(working.since)
  clock = (await fixture('attendance.clock.mine', {}, 'employee-user')) as unknown as Row
  assert.equal(clock.onClock, true, 'a repeated check-in must not clock the employee out')

  const resultPage = await (await e2e.client.get('/my/work?result=in&lang=en')).text()
  assert.match(resultPage, /Checked in/)
  assert.match(resultPage, /data-ui="notice"[^>]*data-tone="positive"/)

  const checkedOut = await e2e.client.post('/my/work?lang=en', form({ action: 'punch', expect: 'out' }), {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    redirect: 'manual',
  })
  assert.equal(checkedOut.status, 303)
  assert.equal(checkedOut.headers.get('location'), '/my/work?result=out&lang=en')

  const refusedLeave = await e2e.client.post(
    '/my/work?leave=1&lang=en',
    form({ action: 'leave', leaveTypeId: 'annual', dateFrom, dateTo, portion: 'full' }),
    {
      headers: {
        'content-type': 'application/x-www-form-urlencoded',
        origin: 'https://cross-site.example',
      },
      redirect: 'manual',
    },
  )
  assert.equal(refusedLeave.status, 403)
  assert.equal(((await fixture('hr.leave.mine', {}, 'employee-user')) as unknown as Row[]).length, 0)

  const invalid = await e2e.client.post(
    '/my/work?leave=1&lang=vi',
    form({
      action: 'leave',
      leaveTypeId: 'annual',
      dateFrom: dateTo,
      dateTo: dateFrom,
      portion: 'morning',
      reason: 'Khám bệnh',
    }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(invalid.status, 422)
  assert.equal(await invalid.text(), 'dateTo: Khoảng ngày nghỉ không hợp lệ.')

  const requested = await e2e.client.post(
    '/my/work?leave=1&lang=en',
    form({
      action: 'leave',
      leaveTypeId: 'annual',
      dateFrom,
      dateTo,
      portion: 'full',
      reason: 'Family appointment',
    }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(requested.status, 303)
  assert.equal(requested.headers.get('location'), '/my/work?result=success&lang=en')
  const afterLeave = await mine('/my/work?result=success&lang=en')
  assert.equal(afterLeave.result, 'Success')
  const day = (value: string) => value.replace(/(\d+)-(\d+)-(\d+)/u, '$2/$3/$1')
  assert.deepEqual(
    afterLeave.panel.envelope.data.leaves.map(({ id: _id, ...row }) => row),
    [{ leaveType: 'annual', dates: `${day(dateFrom)} – ${day(dateTo)}`, days: '2', state: 'requested' }],
  )
  assert.deepEqual(
    afterLeave.panel.envelope.data.sessions.map((row) => row.state),
    ['closed'],
  )

  const legacyPunch = await e2e.client.post('/my/work?lang=en', form({ action: 'punch' }), {
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    redirect: 'manual',
  })
  assert.equal(legacyPunch.status, 303, 'the legacy punch POST without expect remains compatible')
  assert.equal(legacyPunch.headers.get('location'), '/my/work?result=in&lang=en')
})

test('Attendance My Work HTTP: session month follows attendance policy while schedule follows employee timezone', async (t) => {
  t.mock.timers.enable({
    apis: ['Date'],
    now: new Date('2026-07-31T17:30:00.000Z'),
  })
  const { e2e, fixture } = await bootMyWork(t)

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
  const rosterId = 'root:default:2026-07-27'
  await fixture(
    'hr.shiftTemplate.save',
    {
      id: 'tokyo-august-day',
      code: 'AUG-DAY',
      name: 'August day',
      branchId: 'root:default',
      startTime: '08:00',
      endTime: '16:00',
      breakMinutes: 0,
      timezone: 'Asia/Ho_Chi_Minh',
    },
    'admin',
  )
  await fixture(
    'hr.rotation.save',
    {
      id: 'tokyo-august-rotation',
      name: 'August rotation',
      cycleWeeks: 1,
      slots: [{ weekIndex: 0, weekday: 6, shiftTemplateId: 'tokyo-august-day' }],
    },
    'admin',
  )
  await fixture(
    'hr.rotation.assign',
    {
      id: 'employee-august-rotation',
      employeeId: 'employee-1',
      rotationId: 'tokyo-august-rotation',
      branchId: 'root:default',
      anchorDate: '2026-07-27',
      effectiveFrom: '2026-07-27',
    },
    'admin',
  )
  await fixture('hr.roster.generate', { branchId: 'root:default', weekStart: '2026-07-27' }, 'admin')
  await fixture('hr.roster.managePublish', { id: rosterId, version: 1 }, 'admin')
  await fixture('attendance.punch.self', { expect: 'in' }, 'employee-user')
  await fixture('attendance.punch.self', { expect: 'out' }, 'employee-user')

  const response = await e2e.client.get('/my/work/context?lang=en')
  assert.equal(response.status, 200)
  const { data } = (await response.json()) as { data: MyWorkData }
  assert.equal(data.profile?.timezone, 'Asia/Ho_Chi_Minh', 'the profile keeps the employee timezone')
  assert.deepEqual(
    data.shifts.map((row) => [row.date, row.start, row.stop]),
    [['Sat, 08/01', '08:00', '16:00']],
    'the schedule uses the employee-local August date range',
  )
  assert.deepEqual(
    data.sessions.map((row) => [row.date, row.start]),
    [['Sat, 08/01', '00:30']],
    'the session uses the policy-local July month instead of the employee-local August month',
  )
})
