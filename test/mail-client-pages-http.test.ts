// The inbox, my activities and the outbox over HTTP: each page as the client reads it, the reads
// behind their dialogs, the forms their addresses took before the dialogs, and who is refused.
import assert from 'node:assert/strict'
import { test, type TestContext } from 'node:test'
import type { Row } from '@faifoapp/ketjs'
import { createTestDeployment } from '@faifoapp/ketjs/testing'
import { faifosuite } from '../apps/faifosuite/deployment.ts'

const INBOX = '/admin/inbox'
const ACTIVITIES = '/admin/activities'
const OUTBOX = '/admin/outbox'
const FORM = { 'content-type': 'application/x-www-form-urlencoded' }
const PRIVATE = 'reset-link-do-not-show'

const boot = async (t: TestContext) => {
  const app = await createTestDeployment(faifosuite, { worker: false })
  t.after(() => app.close())
  const scope = { company: 'acme', branch: 'root:acme', branches: ['root:acme'] }
  const fixture = (name: string, input: Record<string, unknown>) =>
    app.fixture.call<Row>(name, input, { scope })
  await fixture('partner.savePartner', { id: 'acme-party', kind: 'company', name: 'ACME' })
  await fixture('partner.savePartner', { id: 'customer', kind: 'person', name: 'Khách Lá Xanh' })
  await fixture('company.saveCompany', { id: 'acme', partnerId: 'acme-party', currency: 'VND' })
  for (const [id, superuser] of [
    ['author', true],
    ['reader', true],
    ['clerk', false],
  ] as const) {
    await fixture('partner.savePartner', { id: `${id}-party`, kind: 'person', name: id })
    await fixture('user.createUser', {
      id,
      login: id,
      partnerId: `${id}-party`,
      password: 'correct horse',
      name: id,
      defaultCompanyId: 'acme',
      superuser,
    })
    await fixture('user.grantCompany', { id: `${id}:acme`, userId: id, companyId: 'acme' })
  }
  const signIn = async (login: string) => {
    const client = app.client.anonymous()
    await client.login({ login, password: 'correct horse' })
    const page = async (path: string) => {
      const response = await client.get(path, { headers: { 'x-faifosuite-page': 'data-v1' } })
      assert.equal(response.status, 200, `${path}: ${response.status}`)
      return ((await response.json()) as { data: Record<string, any> }).data
    }
    const read = async (path: string) => {
      const response = await client.get(path)
      assert.equal(response.status, 200, `${path}: ${response.status}`)
      return (await response.json()) as Record<string, any>
    }
    const post = (path: string, values: Record<string, string>, headers: Record<string, string> = FORM) =>
      client.post(path, new URLSearchParams(values), { headers, redirect: 'manual' })
    return { client, page, read, post }
  }
  return { author: await signIn('author'), reader: await signIn('reader'), clerk: await signIn('clerk') }
}

const titles = (list: Record<string, any>, field: string) =>
  list.initial.rows.map((row: Record<string, unknown>) => row[field])

test('the inbox lists, searches and opens notifications, and its old forms still work', async (t) => {
  const { author, reader } = await boot(t)
  await reader.client.call('partner_mail_backend.follow', { targetId: 'customer' })
  for (const [id, body] of [
    ['first', 'Báo giá 50% đã gửi khách'],
    ['second', 'Khách hẹn lấy hàng'],
  ])
    await author.client.call('partner_mail_backend.post', { id, targetId: 'customer', kind: 'note', body })

  const { list, markAll } = await reader.page(`${INBOX}?lang=vi`)
  assert.equal(markAll.label, 'Đánh dấu tất cả đã đọc')
  assert.equal(list.initial.total, 2)
  assert.deepEqual(list.initial.counts, { unread: 2, all: 2 })
  assert.deepEqual(titles(list, 'state'), ['unread', 'unread'])
  assert.deepEqual(titles(list, 'title'), ['Khách Lá Xanh', 'Khách Lá Xanh'])
  assert.deepEqual(titles((await reader.page(`${INBOX}?lang=vi&q=50%25`)).list, 'body'), [
    'Báo giá 50% đã gửi khách',
  ])

  // The page itself draws the same list on the server, and holds no message.
  const html = await (await reader.client.get(`${INBOX}?lang=vi`)).text()
  assert.match(html, /data-island="backend\.row-list"/)
  assert.match(html, /mail-inbox-help/)
  assert.doesNotMatch(html, /Khách hẹn lấy hàng/)

  const id = list.initial.rows.find((row: Row) => row.body === 'Khách hẹn lấy hàng').id
  const at = `${INBOX}/${encodeURIComponent(id)}/context?lang=vi`
  const { data, messages } = await reader.read(at)
  assert.equal(data.record.body, 'Khách hẹn lấy hàng')
  assert.equal(data.record.href, '/admin/partner/partners/customer?lang=vi')
  assert.deepEqual(data.permissions, { read: true })
  assert.equal(messages['mail_backend.action.markRead'], 'Đánh dấu đã đọc')
  // Someone else's notification is not there for the author.
  assert.equal((await author.client.get(at)).status, 404)

  assert.equal(
    (await reader.post(INBOX, { id }, { ...FORM, origin: 'https://cross-site.example' })).status,
    403,
  )
  assert.equal((await reader.post(INBOX, { action: 'burn', id })).status, 400)
  const marked = await reader.post(`${INBOX}?unreadOnly=false`, { id })
  assert.equal(marked.status, 303)
  assert.equal(marked.headers.get('location'), `${INBOX}?unreadOnly=false`)
  assert.deepEqual((await reader.page(INBOX)).list.initial.counts, { unread: 1, all: 2 })
  // A read notification still opens, without the command that would read it again.
  assert.deepEqual((await reader.read(at)).data.permissions, { read: false })

  assert.equal((await reader.post(INBOX, { action: 'readAll' })).status, 303)
  const done = (await reader.page(`${INBOX}?unreadOnly=true&page=9`)).list.initial
  assert.equal(done.total, 0)
  assert.equal(done.isEmpty, false, 'an inbox that was read is not an empty one')
  assert.equal(done.href, INBOX, 'the default choice and the first page leave the address')
  assert.equal(done.clear, `${INBOX}?unreadOnly=false`)
  assert.equal((await reader.page(`${INBOX}?unreadOnly=false`)).list.initial.total, 2)
})

test('my activities list, search and open, and their old forms still work', async (t) => {
  const { author, reader } = await boot(t)
  const call = (name: string, input: Record<string, unknown>) => author.client.call(name, input)
  await call('activity.saveType', {
    id: 'call',
    name: 'Gọi điện',
    category: 'call',
    icon: 'check',
    defaultDelayDays: 0,
    chainingPolicy: 'none',
    sequence: 10,
    active: true,
  })
  await call('uom.saveUnit', { id: 'unit', name: 'Cái', relativeFactor: '1' })
  await call('product.saveTemplate', {
    id: 'shirt',
    name: 'Áo mẫu',
    type: 'goods',
    uomId: 'unit',
    listPrice: '100',
  })
  for (const [id, summary, dueDate] of [
    ['late', 'Gọi lại khách', '2020-01-02'],
    ['later', 'Gửi mẫu áo', '2999-12-31'],
    ['third', 'Thu hồi mẫu', '2999-12-31'],
  ])
    await call('product_activity_backend.schedule', {
      id,
      targetId: 'shirt',
      typeId: 'call',
      assigneeUserId: 'reader',
      summary,
      dueDate,
    })

  const { list } = await reader.page(`${ACTIVITIES}?lang=vi`)
  assert.deepEqual(titles(list, 'summary'), ['Gọi lại khách', 'Gửi mẫu áo', 'Thu hồi mẫu'])
  assert.equal(list.initial.rows[0].state, 'overdue')
  assert.match(list.initial.rows[0].due, /0?2\/0?1\/2020/, 'a due day has no clock to shift it')
  assert.equal(list.initial.counts.open, 3)
  assert.deepEqual(titles((await reader.page(`${ACTIVITIES}?q=g%E1%BB%ADi`)).list, 'id'), ['later'])

  const at = `${ACTIVITIES}/late/context?lang=vi`
  const { data } = await reader.read(at)
  assert.equal(data.record.target, 'Áo mẫu')
  assert.equal(data.record.href, '/admin/product/templates/shirt?lang=vi')
  assert.deepEqual(data.permissions, { complete: true, reschedule: true, cancel: true })
  assert.equal((await author.client.get(at)).status, 404, 'an activity is its assignee’s alone')

  assert.equal((await reader.post(ACTIVITIES, { action: 'burn', id: 'late' })).status, 400)
  const cross = { ...FORM, origin: 'https://cross-site.example' }
  assert.equal((await reader.post(ACTIVITIES, { action: 'cancel', id: 'late' }, cross)).status, 403)
  assert.equal(
    (await reader.post(ACTIVITIES, { action: 'complete', id: 'late', feedback: '' })).status,
    303,
    'feedback may be left empty',
  )
  assert.equal(
    (await reader.post(ACTIVITIES, { action: 'reschedule', id: 'later', dueDate: '2999-01-05' })).status,
    303,
  )
  assert.equal((await reader.post(ACTIVITIES, { action: 'cancel', id: 'third' })).status, 303)
  assert.deepEqual(titles((await reader.page(ACTIVITIES)).list, 'id'), ['later'])
  assert.equal((await reader.read(`${ACTIVITIES}/later/context`)).data.record.dueDate, '2999-01-05')
  const all = (await reader.page(`${ACTIVITIES}?includeDone=true`)).list.initial
  assert.equal(all.total, 3)
  assert.deepEqual((await reader.read(at)).data.permissions, {
    complete: false,
    reschedule: false,
    cancel: false,
  })
})

test('the outbox lists, narrows and opens deliveries without what they say', async (t) => {
  const { author } = await boot(t)
  const call = (name: string, input: Record<string, unknown>) => author.client.call(name, input)
  await call('partner_mail_backend.post', {
    id: 'note',
    targetId: 'customer',
    kind: 'note',
    body: 'Gửi xác nhận',
  })
  for (const [id, name] of [
    ['confirm', 'Xác nhận đơn'],
    ['invite', 'Mời đăng nhập'],
  ])
    await call('mail_transport.saveTemplate', {
      id,
      name,
      fromAddress: 'shop@example.test',
      subjectTemplate: PRIVATE,
      textTemplate: PRIVATE,
      allowedKeys: [],
      active: true,
    })
  const queue = (id: string, templateId: string, more = {}) =>
    call('mail_transport.queueTemplate', {
      id,
      templateId,
      context: {},
      to: [{ address: `${id}@example.test` }],
      bcc: [{ address: 'hidden@example.test' }],
      ...more,
    })
  await queue('one', 'confirm', { messageId: 'note' })
  await queue('two', 'invite')
  await queue('three', 'invite')

  const { list } = await author.page(`${OUTBOX}?lang=vi`)
  assert.equal(list.initial.total, 3)
  const one = list.initial.rows.find((row: Row) => row.id === 'one')
  assert.deepEqual(
    [one.title, one.recipients, one.target, one.state],
    ['Xác nhận đơn', 'one@example.test', 'Khách Lá Xanh', 'queued'],
  )
  // Search reads the template's and the record's name, and takes "%" as the character it is.
  const found = async (query: string) => titles((await author.page(`${OUTBOX}?${query}`)).list, 'id').sort()
  assert.deepEqual(await found('q=%C4%91%C4%83ng'), ['three', 'two'])
  assert.deepEqual(await found('q=l%C3%A1+xanh'), ['one'])
  assert.deepEqual(await found('q=%25'), [])
  assert.deepEqual(await found('state=nonsense'), ['one', 'three', 'two'])

  const at = `${OUTBOX}/one/context?lang=vi`
  const { data } = await author.read(at)
  assert.deepEqual(data.permissions, { retry: false, cancel: true })
  assert.doesNotMatch(JSON.stringify([list, data]), new RegExp(`${PRIVATE}|hidden@`))
  assert.equal((await author.client.get(`${OUTBOX}/none/context`)).status, 404)

  assert.equal((await author.post(OUTBOX, { action: 'burn', id: 'one' })).status, 400)
  assert.equal(
    (await author.post(OUTBOX, { action: 'cancel', id: 'one' }, { ...FORM, origin: 'https://x.example' }))
      .status,
    403,
  )
  assert.equal((await author.post(OUTBOX, { action: 'cancel', id: 'one' })).status, 303)
  assert.deepEqual(await found('state=cancelled'), ['one'])
  assert.deepEqual(await found('state=queued&q=l%C3%A1+xanh'), [])
  assert.deepEqual((await author.read(at)).data.permissions, { retry: false, cancel: false })
})

test('someone without the grants is refused every page and read', async (t) => {
  const { clerk } = await boot(t)
  for (const path of [INBOX, ACTIVITIES, OUTBOX]) {
    for (const address of [path, `${path}/any/context`])
      assert.equal((await clerk.client.get(address)).status, 403, address)
    const read = await clerk.client.post(`${path}/read`, JSON.stringify({ href: path }), {
      headers: { 'content-type': 'application/json' },
    })
    assert.equal(read.status, 403, `${path}/read`)
  }
})
