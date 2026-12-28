import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'
import { withoutIslandProps } from './helpers/shell.ts'

const BASE = '/admin/manufacturing'

const boot = async (t: { after(fn: () => Promise<unknown>): void }) => {
  const e2e = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => e2e.close())
  const fixture = (name: string, input: Record<string, unknown>) =>
    e2e.fixture.call(name, input, { scope: { company: 'acme', branches: null } }) as Promise<Row>
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' })
  await fixture('user.saveRole', { id: 'reader', name: 'Reader' })
  for (const fnKey of [
    'manufacturing.listWorkCenters',
    'manufacturing.getWorkCenter',
    'manufacturing.getQualityTemplate',
    'manufacturing.listOperatorSkills',
    'manufacturing.listMakeToOrder',
  ])
    await fixture('user.grantFunction', { id: fnKey, roleId: 'reader', fnKey })
  for (const id of ['admin', 'reader']) {
    await fixture('user.createUser', {
      id,
      login: id,
      password: 'test-password',
      name: id,
      defaultCompanyId: 'acme',
      superuser: id === 'admin',
    })
    await fixture('user.grantCompany', { id: `${id}:acme`, userId: id, companyId: 'acme' })
  }
  await fixture('user.assignRole', { id: 'reader-role', userId: 'reader', roleId: 'reader' })
  await fixture('manufacturing.saveWorkCenter', { id: 'cut', code: 'CUT', name: 'Bàn cắt', skill: 'cut' })
  await fixture('manufacturing.saveQualityTemplate', {
    id: 'seam',
    name: 'Đường may',
    criteria: [{ name: 'Độ rộng', kind: 'range', min: '2', max: '4' }],
  })
  await e2e.client.login({ login: 'admin', password: 'test-password' })
  const reader = e2e.client.anonymous()
  await reader.login({ login: 'reader', password: 'test-password' })
  const command = async (screen: string, input: Record<string, unknown>, client = e2e.client) => {
    const response = await client.request(`${BASE}/${screen}/command?lang=vi`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(input),
    })
    const answer = await response.text()
    const body = (answer.startsWith('{') ? JSON.parse(answer) : {}) as {
      value?: Row
      errors?: Row[]
      message?: string
    }
    return { status: response.status, body }
  }
  return { e2e, fixture, reader, command }
}

const screens = [
  { page: 'work-centers/cut', command: 'work-centers' },
  { page: 'quality-templates/seam', command: 'quality-templates' },
  { page: 'skills', command: 'skills' },
  { page: 'make-to-order', command: 'make-to-order' },
]

const forbidden = {
  ok: false,
  message: 'Bạn không còn quyền thực hiện việc này. Hãy hỏi quản trị viên.',
}

test('manufacturing form pages HTTP: context reads, command writes, and a reader gets neither the runtime nor a write', async (t) => {
  const { e2e, reader, command } = await boot(t)
  for (const screen of screens) {
    const read = await e2e.client.get(`${BASE}/${screen.page}/context?lang=vi`)
    assert.equal(read.status, 200, screen.page)
    assert.equal(read.headers.get('cache-control'), 'no-store')
    const envelope = (await read.json()) as { data: { view: Row; lang: string }; messages: Row }
    assert.equal(envelope.data.lang, 'vi')
    assert.ok(envelope.data.view, screen.page)
    assert.ok(envelope.messages['manufacturing_backend.error.invalid'])

    assert.equal((await e2e.client.get(`${BASE}/${screen.command}/command?lang=vi`)).status, 405)
    assert.match(
      await (await e2e.client.get(`${BASE}/${screen.page}?lang=vi`)).text(),
      /data-record-page-runtime/,
    )

    // What a reader may open they read as a plain page, and a write of theirs is refused.
    const page = await reader.get(`${BASE}/${screen.page}?lang=vi`)
    assert.equal(page.status, 200, screen.page)
    assert.doesNotMatch(await page.text(), /data-record-page-runtime/)
    const refused = await command(
      screen.command,
      { id: screen.page.split('/')[1] ?? '', name: 'Khác' },
      reader,
    )
    assert.deepEqual([refused.status, refused.body], [403, forbidden], screen.page)
  }
  // The orders, operations and BOMs answer the same words.
  for (const path of ['order-command', 'new/command', 'work/command', 'boms/record-command']) {
    const response = await reader.request(`${BASE}/${path}?lang=vi`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ id: 'any', action: 'start' }),
    })
    assert.deepEqual([response.status, await response.json()], [403, forbidden], path)
  }
  const kept = (await (await e2e.client.get(`${BASE}/work-centers/cut/context`)).json()) as {
    data: { view: { values: Row } }
  }
  assert.equal(kept.data.view.values.name, 'Bàn cắt')
})

const criteriaOf = async (e2e: Awaited<ReturnType<typeof boot>>['e2e']) =>
  (await e2e.client.call<Row>('manufacturing.getQualityTemplate', { id: 'seam' })).value.criteria as Row[]

test('manufacturing form pages HTTP: a criterion moved or removed elsewhere never lends its row to an old edit', async (t) => {
  const { e2e, fixture, command } = await boot(t)
  const row = (name: string, id?: unknown) => ({
    ...(id ? { id } : {}),
    name,
    kind: 'range',
    min: '1',
    max: '4',
  })
  const save = (version: number, criteria: Row[]) =>
    fixture('manufacturing.saveQualityTemplate', { id: 'seam', name: 'Đường may', version, criteria })
  const [width] = await criteriaOf(e2e)
  await save(1, [row('Độ rộng', width!.id), row('Độ dài'), row('Độ căng')])
  const [, length, tension] = await criteriaOf(e2e)
  const shown = async () => (await criteriaOf(e2e)).map((criterion) => [criterion.name, criterion.max])

  // One page edits the length at revision 2; meanwhile another puts the tension first.
  const edit = { id: 'seam', name: 'Đường may', active: '1' }
  const criteria = JSON.stringify({ updated: [{ id: length!.id, values: { max: 9 } }] })
  await save(2, [row('Độ căng', tension!.id), row('Độ rộng', width!.id), row('Độ dài', length!.id)])
  const stale = await command('quality-templates', { ...edit, version: '2', criteria })
  assert.equal(stale.status, 422)
  assert.deepEqual(stale.body.errors, [{ field: 'version', code: 'manufacturing.error.version' }])
  // The next try, over the rows as they are now, edits the length and only the length.
  assert.equal((await command('quality-templates', { ...edit, version: '3', criteria })).status, 200)
  assert.deepEqual(await shown(), [
    ['Độ căng', '4'],
    ['Độ rộng', '4'],
    ['Độ dài', '9'],
  ])

  // Then the length is removed elsewhere and a new criterion takes its place in the list.
  await save(4, [row('Độ căng', tension!.id), row('Độ rộng', width!.id), row('Màu chỉ')])
  const before = await shown()
  assert.equal((await command('quality-templates', { ...edit, version: '4', criteria })).status, 422)
  const gone = await command('quality-templates', { ...edit, version: '5', criteria })
  assert.equal(gone.status, 422)
  assert.equal(gone.body.errors?.[0]?.code, 'manufacturing_backend.error.criterionGone')
  const native = await e2e.client.post(
    `${BASE}/quality-templates/seam?lang=vi`,
    new URLSearchParams({ ...edit, version: '5', criteria }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(native.status, 200)
  assert.match(await native.text(), /Chỉ tiêu bạn đang sửa đã bị xóa ở phiên khác/)
  assert.deepEqual(await shown(), before)
  const ids = (await criteriaOf(e2e)).map((criterion) => criterion.id)
  assert.equal(new Set([...ids, length!.id]).size, 4, 'a new criterion never takes the id of a removed one')
})

test('manufacturing form pages HTTP: a template saved from an old revision is refused and keeps the other edit', async (t) => {
  const { e2e, command } = await boot(t)
  const [width] = await criteriaOf(e2e)
  const criteria = (values: Row) => JSON.stringify({ updated: [{ id: width!.id, values }] })
  const edit = { id: 'seam', active: '1', version: '1' }
  const first = await command('quality-templates', {
    ...edit,
    name: 'Đường may túi',
    criteria: criteria({ max: 5 }),
  })
  assert.deepEqual([first.status, first.body.value], [200, { id: 'seam' }])

  const stale = await command('quality-templates', {
    ...edit,
    name: 'Bản cũ',
    criteria: criteria({ max: 9 }),
  })
  assert.equal(stale.status, 422)
  assert.deepEqual(stale.body.errors, [{ field: 'version', code: 'manufacturing.error.version' }])

  // The native form carries the same revision, and its refusal shows the grid as it was typed.
  const native = await e2e.client.post(
    `${BASE}/quality-templates/seam?lang=vi`,
    new URLSearchParams({ ...edit, name: 'Bản cũ', criteria: criteria({ max: 9 }) }),
    { headers: { 'content-type': 'application/x-www-form-urlencoded' }, redirect: 'manual' },
  )
  assert.equal(native.status, 200)
  const page = await native.text()
  assert.match(withoutIslandProps(page), /value="Bản cũ"/)
  assert.match(page, /carry/)

  const held = (await e2e.client.call<Row>('manufacturing.getQualityTemplate', { id: 'seam' })).value
  assert.equal(held.name, 'Đường may túi')
  assert.deepEqual(
    (held.criteria as Row[]).map((row) => row.max),
    ['5'],
  )
})

test('manufacturing form pages HTTP: a template in use opens ticked, so saving it does not archive it', async (t) => {
  const { e2e } = await boot(t)
  const page = await (await e2e.client.get(`${BASE}/quality-templates/seam?lang=vi`)).text()
  assert.match(page, /<input[^>]*name="active"[^>]*\bchecked/)
})

test('manufacturing form pages HTTP: a command names the refused field, and creating answers the new id', async (t) => {
  const { command } = await boot(t)
  const center = { name: 'Bàn may', capacity: '1', timeEfficiency: '100', costPerHour: '0' }
  const taken = await command('work-centers', { ...center, id: '', code: 'CUT' })
  assert.equal(taken.status, 422)
  assert.equal(taken.body.errors?.[0]?.field, 'code')
  const made = await command('work-centers', { ...center, id: '', code: 'SEW' })
  assert.equal(made.status, 200)
  assert.ok(made.body.value?.id)
  const archived = await command('work-centers', { id: made.body.value?.id, action: 'archive' })
  assert.equal(archived.status, 200)
})
