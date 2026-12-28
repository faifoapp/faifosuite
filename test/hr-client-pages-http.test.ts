// The HR screens over HTTP: each page as the client reads it, the record contexts behind their
// dialogs, the addresses that existed before the dialogs, and who is refused.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { validateForm } from '@faifoapp/ketjs-view'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import {
  employeeForm,
  employeeSaveForm,
} from '../packages/faifosuite/src/modules/hr_backend/screens/employees/form.ts'
import {
  addDays,
  mondayOf,
  todayIn,
} from '../packages/faifosuite/src/modules/hr_backend/screens/roster/week.ts'

const BRANCH = 'root:default'
const WEEK = '2026-08-17'
const FORM = { 'content-type': 'application/x-www-form-urlencoded' }
const CROSS = { ...FORM, origin: 'https://cross-site.example' }

const boot = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'default', branch: BRANCH, branches: [BRANCH] }
  const fixture = async <T = Row>(name: string, input: Record<string, unknown>): Promise<T> => {
    const value = (await app.fixture.call<Row>(name, input, { scope, actor: 'admin' })).value as Row
    assert.notEqual(value?.ok, false, `${name}: ${JSON.stringify(value)}`)
    return value as unknown as T
  }
  // Only the system may set a password, so accounts are created without an actor.
  const account = async (input: Record<string, unknown>) => {
    const { value } = await app.fixture.call<Row>('user.createUser', input, { scope })
    assert.equal(value.ok, true, JSON.stringify(value))
  }
  await fixture('partner.savePartner', { id: 'default-party', kind: 'company', name: 'Két Việt' })
  await fixture('company.saveCompany', {
    id: 'default',
    code: 'KET',
    partnerId: 'default-party',
    currency: 'VND',
  })
  for (const [id, superuser] of [
    ['admin', true],
    ['clerk', false],
  ] as const) {
    await account({
      id,
      login: id,
      password: 'correct horse',
      name: id,
      defaultCompanyId: 'default',
      defaultBranchId: BRANCH,
      superuser,
    })
    await fixture('user.grantCompany', { id: `${id}:default`, userId: id, companyId: 'default' })
  }
  await fixture('hr.department.save', { id: 'operations', name: 'Vận hành' })
  await fixture('hr.job.save', { id: 'packer', name: 'Đóng gói' })
  await fixture('partner.savePartner', { id: 'minh-party', kind: 'person', name: 'Nguyễn Minh Anh' })
  await fixture('hr.employee.save', {
    id: 'minh',
    code: 'NV001',
    partnerId: 'minh-party',
    departmentId: 'operations',
    jobId: 'packer',
    homeBranchId: BRANCH,
    timezone: 'Asia/Ho_Chi_Minh',
    startDate: '2026-01-01',
  })
  await app.client.login({ login: 'admin', password: 'correct horse' })
  const page = async (path: string) => {
    const response = await app.client.get(path, { headers: { 'x-faifosuite-page': 'data-v1' } })
    assert.equal(response.status, 200)
    return ((await response.json()) as { data: Record<string, any> }).data
  }
  const context = async (path: string) => {
    const response = await app.client.get(path)
    assert.equal(response.status, 200)
    return (await response.json()) as { data: Record<string, any>; messages: Record<string, string> }
  }
  const post = (path: string, values: Record<string, string>, headers: Record<string, string> = FORM) =>
    app.client.post(path, new URLSearchParams(values), { headers, redirect: 'manual' })
  const location = async (path: string) => {
    const response = await app.client.get(path, { redirect: 'manual' })
    assert.equal(response.status, 303)
    return response.headers.get('location')
  }
  return { app, fixture, page, context, post, location }
}

test('HR employees: list data, dialog context, saved links and posted forms', async (t) => {
  const { app, fixture, page, context, post, location } = await boot(t)

  const shown = await page('/admin/hr?lang=en')
  assert.equal(shown.createHref, '/admin/hr?lang=en&record=hr.employee%3Anew')
  assert.deepEqual(
    shown.list.initial.rows.map((row: Row) => [row.code, row.name, row.state]),
    [['NV001', 'Nguyễn Minh Anh', 'active']],
  )
  assert.match(String(shown.list.initial.rows[0].branch), /KET|Main|branch/iu)
  assert.notEqual(shown.list.initial.rows[0].branch, BRANCH, 'the branch reads by name, not by id')

  assert.equal(await location('/admin/hr?create=1&lang=vi'), '/admin/hr?lang=vi&record=hr.employee%3Anew')
  assert.equal(await location('/admin/hr?edit=minh&lang=vi'), '/admin/hr?lang=vi&record=hr.employee%3Aminh')
  assert.equal((await app.client.get('/admin/hr?edit=missing')).status, 404)

  const edit = await context('/admin/hr/employees/minh/context?lang=en')
  assert.deepEqual(
    [edit.data.record.code, edit.data.record.departmentId, edit.data.record.jobId],
    ['NV001', 'operations', 'packer'],
  )
  assert.ok(edit.data.choices.users.some((row: Row) => row.value === 'clerk'))
  assert.equal(edit.messages['hr_backend.action.save'], 'Save')
  assert.equal((await context('/admin/hr/employees/new/context')).data.record.homeBranchId, BRANCH)
  assert.equal((await app.client.get('/admin/hr/employees/missing/context')).status, 404)

  const typed = {
    code: 'NV002',
    name: 'Lê Thu Hà',
    homeBranchId: BRANCH,
    timezone: 'Asia/Ho_Chi_Minh',
    startDate: '2026-09-01',
  }
  assert.equal((await post('/admin/hr?lang=en', typed, CROSS)).status, 403)
  assert.equal((await post('/admin/hr?lang=en', { ...typed, homeBranchId: 'missing' })).status, 422)
  const created = await post('/admin/hr?create=1&lang=en', typed)
  assert.equal(created.status, 303)
  assert.equal(created.headers.get('location'), '/admin/hr?lang=en')

  const edited = await post('/admin/hr?edit=minh&lang=en', {
    code: 'NV001A',
    homeBranchId: BRANCH,
    timezone: 'UTC',
    startDate: '2026-01-02',
    endDate: '2026-12-31',
    active: '1',
  })
  assert.equal(edited.status, 303)
  const all = () => fixture<Row[]>('hr.employee.manageList', { includeArchived: true })
  const minh = async () => (await all()).find((row) => row.id === 'minh')!
  const saved = await minh()
  assert.deepEqual(
    [saved.code, saved.partnerId, saved.departmentId, saved.jobId, saved.endDate, saved.active],
    ['NV001A', 'minh-party', 'operations', 'packer', '2026-12-31', true],
  )
  assert.equal((await post('/admin/hr?lang=vi', { action: 'archive', id: 'minh' })).status, 303)
  assert.equal((await minh()).active, false)
  assert.equal((await post('/admin/hr?lang=vi', { action: 'restore', id: 'minh' })).status, 303)
  assert.equal((await minh()).active, true)
})

test('an employee is saved without a name, and refused without a code, before anything is sent', () => {
  const values = {
    code: ' NV01 ',
    userId: null,
    homeBranchId: 'root:north',
    timezone: 'Asia/Ho_Chi_Minh',
    startDate: '2026-01-01',
    endDate: null,
  }
  const saved = validateForm(employeeSaveForm, values)
  assert.ok(saved.valid)
  assert.equal(saved.values.code, 'NV01')
  assert.ok(!('name' in saved.values))
  const refused = validateForm(employeeSaveForm, { ...values, code: ' ' })
  assert.ok(!refused.valid)
  // A new employee still needs the name.
  assert.ok(!validateForm(employeeForm, values).valid)
})

test('HR leave: list data, decision context and posted decisions', async (t) => {
  const { app, fixture, page, context, post } = await boot(t)
  await fixture('hr.leaveType.save', { id: 'annual', code: 'AL', name: 'Phép năm', paid: true })
  await fixture('hr.leave.manageAllocation', {
    id: 'minh:annual:2026',
    employeeId: 'minh',
    leaveTypeId: 'annual',
    year: 2026,
    days: '1',
  })
  for (const day of [1, 2, 3])
    await fixture('hr.leave.request', {
      id: `leave-${day}`,
      employeeId: 'minh',
      leaveTypeId: 'annual',
      dateFrom: `2026-09-0${day}`,
      dateTo: `2026-09-0${day}`,
      portion: 'full',
      reason: `Yêu cầu ${day}`,
    })

  const shown = await page('/admin/hr/leaves?lang=vi&preset=requested&q=leave-2')
  assert.deepEqual(
    shown.list.initial.rows.map((row: Row) => [row.id, row.employee, row.range, row.days]),
    [['leave-2', 'NV001 · Nguyễn Minh Anh', '02/09/2026', 1]],
  )
  assert.equal((await context('/admin/hr/leaves/leave-1/context')).data.permissions.decide, true)

  const at = (id: string) => `/admin/hr/leaves?preset=requested&lang=en&id=${id}`
  assert.equal((await post(at('leave-1'), { action: 'approved' }, CROSS)).status, 403)
  const approved = await post(at('leave-1'), { action: 'approved' })
  assert.equal(approved.status, 303)
  assert.equal(approved.headers.get('location'), '/admin/hr/leaves?preset=requested&lang=en')
  const overdrawn = await post(at('leave-2'), { action: 'approved' })
  assert.equal(overdrawn.status, 422)
  assert.match(await overdrawn.text(), /not enough leave balance/)
  assert.equal((await post(at('leave-3'), { action: 'rejected' })).status, 303)
  const states = (await fixture<Row[]>('hr.leave.manageList', {}))
    .map((row) => `${row.id}:${row.state}`)
    .sort()
  assert.deepEqual(states, ['leave-1:approved', 'leave-2:requested', 'leave-3:rejected'])
  assert.equal((await context('/admin/hr/leaves/leave-1/context')).data.permissions.decide, false)
  assert.equal((await app.client.get('/admin/hr/leaves/missing/context')).status, 404)
})

test('HR roster: the week chosen, its context and posted commands', async (t) => {
  const { app, fixture, page, context, post, location } = await boot(t)
  await fixture('hr.shiftTemplate.save', {
    id: 'day',
    code: 'DAY',
    name: 'Ca ngày',
    branchId: BRANCH,
    startTime: '08:00',
    endTime: '17:00',
    breakMinutes: 60,
    timezone: 'Asia/Ho_Chi_Minh',
  })
  await fixture('hr.rotation.save', {
    id: 'weekly',
    name: 'Ca tuần',
    cycleWeeks: 1,
    slots: [{ weekIndex: 0, weekday: 1, shiftTemplateId: 'day' }],
  })
  await fixture('hr.rotation.assign', {
    id: 'minh-rotation',
    employeeId: 'minh',
    rotationId: 'weekly',
    branchId: BRANCH,
    anchorDate: WEEK,
    effectiveFrom: WEEK,
  })
  const weekPath = '/admin/hr/roster?lang=en&branchId=root%3Adefault&week=2026-08-17'
  assert.equal(await location('/admin/hr/roster?branch=root%3Adefault&week=2026-08-17&lang=en'), weekPath)

  // Any day of the week shows that week.
  const shown = await page('/admin/hr/roster?lang=en&branchId=root%3Adefault&week=2026-08-20')
  assert.equal(shown.picker.weekStart, WEEK)
  assert.equal(shown.panel.id, `${BRANCH}:${WEEK}`)
  assert.equal((await page('/admin/hr/roster?branchId=elsewhere')).panel, null)

  const contextPath = '/admin/hr/roster/root%3Adefault%3A2026-08-17/context?lang=en'
  const may = async () => (await context(contextPath)).data.permissions
  assert.deepEqual(await may(), { generate: true, publish: false, reopen: false })

  const command = '/admin/hr/roster?lang=en'
  const typed = { branchId: BRANCH, weekStart: WEEK }
  assert.equal((await post(command, typed, CROSS)).status, 403)
  assert.equal((await post(command, { ...typed, branchId: 'missing' })).status, 422)
  for (let attempt = 0; attempt < 2; attempt++) {
    const generated = await post(command, typed)
    assert.equal(generated.status, 303)
    assert.equal(generated.headers.get('location'), weekPath)
  }
  const draft = (await context(contextPath)).data
  assert.deepEqual(
    draft.shifts.map((row: Row) => [row.employee, row.start, row.stop]),
    [['Nguyễn Minh Anh', '08:00', '17:00']],
  )
  assert.deepEqual(draft.permissions, { generate: true, publish: true, reopen: false })

  const workflow = (version: number) =>
    `/admin/hr/roster?id=root%3Adefault%3A2026-08-17&version=${version}&branch=root%3Adefault&week=2026-08-17&lang=en`
  assert.equal((await post(workflow(1), { action: 'publish' })).status, 303)
  assert.deepEqual(await may(), { generate: false, publish: false, reopen: true })
  assert.equal((await post(workflow(2), { action: 'reopen' })).status, 303)
  assert.equal((await context(contextPath)).data.roster.version, 3)
  assert.equal((await app.client.get('/admin/hr/roster/root%3Adefault%3A2026-08-18/context')).status, 404)
})

test('HR pages and their reads refuse someone without HR permissions', async (t) => {
  const { app, post } = await boot(t)
  await app.client.logout()
  await app.client.login({ login: 'clerk', password: 'correct horse' })
  for (const path of [
    '/admin/hr',
    '/admin/hr/leaves',
    '/admin/hr/roster',
    '/admin/hr/employees/minh/context',
    '/admin/hr/employees/new/context',
    '/admin/hr/leaves/any/context',
    '/admin/hr/roster/root%3Adefault%3A2026-08-17/context',
  ])
    assert.equal((await app.client.get(path)).status, 403, path)
  for (const path of ['/admin/hr', '/admin/hr/leaves', '/admin/hr/roster'])
    assert.equal((await post(path, {})).status, 403, path)
})

test('a roster week starts on Monday where the reader is', () => {
  assert.equal(mondayOf('2026-08-23'), WEEK)
  assert.equal(mondayOf(WEEK), WEEK)
  assert.equal(mondayOf('2026-02-30'), null)
  assert.equal(mondayOf('soon'), null)
  assert.equal(addDays('2026-12-28', 6), '2027-01-03')
  assert.equal(todayIn('Asia/Ho_Chi_Minh', new Date('2026-08-16T18:00:00Z')), WEEK)
})
