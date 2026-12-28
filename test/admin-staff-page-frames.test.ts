// The admin and staff pages between the click and their answer (screens/*/frame.ts): each page's own view
// with its title and controls in both languages, and nothing the server has not confirmed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToString, validateForm } from '@faifoapp/ketjs-view'
import { translator } from '@faifoapp/ketjs-view/i18n'
import type { RowListProps } from '../packages/faifosuite/src/ui/client/row-list-island.tsx'
import type { ClientPageFrameOf, ClientPageView } from '../packages/faifosuite/src/ui/client-page.ts'
import { activityRescheduleForm } from '../packages/faifosuite/src/modules/activity_backend/screens/mine/form.ts'
import { activitiesFrame } from '../packages/faifosuite/src/modules/activity_backend/screens/mine/frame.ts'
import { activityList } from '../packages/faifosuite/src/modules/activity_backend/screens/mine/list.ts'
import { activitiesPageView } from '../packages/faifosuite/src/modules/activity_backend/screens/mine/shell.ts'
import { leaveRequestForm } from '../packages/faifosuite/src/modules/attendance_backend/screens/my-work/form.ts'
import { myWorkFrame } from '../packages/faifosuite/src/modules/attendance_backend/screens/my-work/frame.ts'
import { myWorkPageView } from '../packages/faifosuite/src/modules/attendance_backend/screens/my-work/shell.tsx'
import { periodReopenForm } from '../packages/faifosuite/src/modules/attendance_backend/screens/period/form.ts'
import { periodFrame } from '../packages/faifosuite/src/modules/attendance_backend/screens/period/frame.ts'
import { periodPageView } from '../packages/faifosuite/src/modules/attendance_backend/screens/period/shell.tsx'
import { employeesFrame } from '../packages/faifosuite/src/modules/hr_backend/screens/employees/frame.ts'
import { employeeListProps } from '../packages/faifosuite/src/modules/hr_backend/screens/employees/list.ts'
import { employeesPageView } from '../packages/faifosuite/src/modules/hr_backend/screens/employees/shell.tsx'
import { leavesFrame } from '../packages/faifosuite/src/modules/hr_backend/screens/leaves/frame.ts'
import { leaveListProps } from '../packages/faifosuite/src/modules/hr_backend/screens/leaves/list.ts'
import { leavesPageView } from '../packages/faifosuite/src/modules/hr_backend/screens/leaves/shell.tsx'
import { rosterReopenForm } from '../packages/faifosuite/src/modules/hr_backend/screens/roster/form.ts'
import { rosterFrame } from '../packages/faifosuite/src/modules/hr_backend/screens/roster/frame.ts'
import { rosterPageView } from '../packages/faifosuite/src/modules/hr_backend/screens/roster/shell.tsx'
import { inboxFrame } from '../packages/faifosuite/src/modules/mail_backend/screens/inbox/frame.ts'
import { inboxList } from '../packages/faifosuite/src/modules/mail_backend/screens/inbox/list.ts'
import { inboxPageView } from '../packages/faifosuite/src/modules/mail_backend/screens/inbox/shell.tsx'
import { workListShape } from '../packages/faifosuite/src/modules/mail_backend/screens/shared/work-list-shape.ts'
import { outboxFrame } from '../packages/faifosuite/src/modules/mail_transport_backend/screens/outbox/frame.ts'
import { outboxList } from '../packages/faifosuite/src/modules/mail_transport_backend/screens/outbox/list.ts'
import { outboxPageView } from '../packages/faifosuite/src/modules/mail_transport_backend/screens/outbox/shell.ts'
import { identitiesFrame } from '../packages/faifosuite/src/modules/oauth_backend/screens/identities/frame.ts'
import { identityListProps } from '../packages/faifosuite/src/modules/oauth_backend/screens/identities/list.ts'
import { identitiesPageView } from '../packages/faifosuite/src/modules/oauth_backend/screens/identities/shell.tsx'
import { providersFrame } from '../packages/faifosuite/src/modules/oauth_backend/screens/providers/frame.ts'
import { providerListProps } from '../packages/faifosuite/src/modules/oauth_backend/screens/providers/list.ts'
import { providersPageView } from '../packages/faifosuite/src/modules/oauth_backend/screens/providers/shell.tsx'
import { accessPoliciesFrame } from '../packages/faifosuite/src/modules/user_backend/screens/access-policies/frame.ts'
import { accessPolicyListProps } from '../packages/faifosuite/src/modules/user_backend/screens/access-policies/list.ts'
import { accessPoliciesPageView } from '../packages/faifosuite/src/modules/user_backend/screens/access-policies/shell.tsx'
import { rolesFrame } from '../packages/faifosuite/src/modules/user_backend/screens/roles/frame.ts'
import { roleListProps } from '../packages/faifosuite/src/modules/user_backend/screens/roles/list.ts'
import { rolesPageView } from '../packages/faifosuite/src/modules/user_backend/screens/roles/shell.tsx'

type Drawn = { data: Record<string, any>; content: string; shown: string }
const drawn =
  <Data>(frame: ClientPageFrameOf<Data>, view: ClientPageView<Data>) =>
  (href: string, lang: string, last?: unknown): Drawn => {
    const _ = translator(frame.words, lang, { fallback: 'vi' })
    const data = frame.data(_, new URL(href, 'http://ket.local'), last as Data)
    const markup = renderToString(view(_, { navigation: true }, data))
    const content = markup
      .split('data-ket-slot="backend.content">')[1]!
      // The closed dialogs (filters, Help) are not part of what stands on screen.
      .replace(/<dialog\b[\s\S]*?<\/dialog>/g, '')
    return { data: data as Record<string, any>, content, shown: content.replace(/<[^>]*>/g, ' ') }
  }

/** What a reader sees, never a message key such as `hr_backend.field.name`. */
const readsAsWords = ({ content, shown }: Drawn, title: string) => {
  assert.match(content, new RegExp(`<h1[^>]*>(?:<[^>]*>)*${title}<`))
  assert.doesNotMatch(shown, /\b(?:[a-z_]+_backend|backend)\.[a-z]/)
}

const lists = [
  ['/admin/hr', drawn(employeesFrame, employeesPageView), 'Nhân viên', 'Employees'],
  ['/admin/hr/leaves', drawn(leavesFrame, leavesPageView), 'Duyệt nghỉ phép', 'Leave approvals'],
  ['/admin/roles', drawn(rolesFrame, rolesPageView), 'Vai trò', 'Roles'],
  [
    '/admin/access-policies',
    drawn(accessPoliciesFrame, accessPoliciesPageView),
    'Tự động gán vai trò',
    'Access rules',
  ],
  [
    '/admin/oauth/providers',
    drawn(providersFrame, providersPageView),
    'Nhà cung cấp đăng nhập',
    'Sign-in providers',
  ],
  [
    '/admin/oauth/identities',
    drawn(identitiesFrame, identitiesPageView),
    'Danh tính ngoài',
    'External identities',
  ],
  ['/admin/inbox', drawn(inboxFrame, inboxPageView), 'Hộp thư thông báo', 'Notification inbox'],
  ['/admin/activities', drawn(activitiesFrame, activitiesPageView), 'Hoạt động của tôi', 'My activities'],
  ['/admin/outbox', drawn(outboxFrame, outboxPageView), 'Hộp thư đi', 'Outbox'],
] as const

for (const [path, draw, vi, en] of lists)
  test(`admin frame: ${path} has its title, search and headings, and no action`, () => {
    for (const [lang, title] of [
      ['vi', vi],
      ['en', en],
    ] as const) {
      const page = draw(`${path}?q=An`, lang)
      readsAsWords(page, title)
      assert.match(page.content, /data-ui="ft-placeholder"/)
      assert.match(page.content, /value="An"/)
      assert.equal(page.data.list.read, '')
      assert.equal(page.data.list.initial, undefined)
      assert.equal(page.data.createHref ?? null, null)
      assert.equal(page.data.markAll ?? null, null)
    }
    // The page shown before gives its columns only, never its rows or actions.
    const first = draw(path, 'vi').data
    const extra = { key: 'extra', label: 'Thêm', format: { kind: 'text', field: 'extra' } }
    const last = {
      ...first,
      createHref: '/new',
      markAll: { label: 'x' },
      list: { ...first.list, columns: [...first.list.columns, extra], initial: { total: 3 } },
    }
    const again = draw(path, 'vi', last).data
    assert.equal(again.list.columns.at(-1).key, 'extra')
    assert.equal(again.list.initial, undefined)
    assert.equal(again.createHref ?? null, null)
    assert.equal(again.markAll ?? null, null)
  })

// The list core keeps every list's answers; what a list still chooses is whether its rows open while stale.
test('admin lists: none opens a row that a new query is replacing', () => {
  const _ = translator({}, 'vi', { fallback: 'vi' })
  const at = { href: '/list', read: '/list/read' }
  const search: RowListProps['controls'] = {
    kind: 'search',
    label: '',
    placeholder: '',
    submitLabel: '',
    facets: { param: 'archived', label: '', options: [] },
  }
  const bar = { query: '' } as Parameters<typeof roleListProps>[1]['bar']
  const drawnLists: Record<string, RowListProps> = {
    employees: employeeListProps(_, { ...at, controls: search, createHref: null }),
    leaves: leaveListProps(_, { ...at, controls: search }),
    providers: providerListProps(_, { ...at, controls: search, createHref: null }),
    identities: identityListProps(_, { ...at, controls: search, createHref: null }),
    roles: roleListProps(_, { ...at, bar }),
    policies: accessPolicyListProps(_, { ...at, bar, createHref: null }),
    inbox: workListShape(inboxList, _, at),
    activities: workListShape(activityList, _, at),
    outbox: workListShape(outboxList, _, at),
  }
  for (const [name, list] of Object.entries(drawnLists)) assert.equal(list.openWhileStale, undefined, name)
})

test('staff forms: a blank reason, day or leave type is refused before anything is sent', () => {
  const leave = {
    leaveTypeId: ' annual ',
    dateFrom: '2027-03-10',
    dateTo: '2027-03-10',
    portion: 'full',
    reason: '',
  }
  const asked = validateForm(leaveRequestForm, leave)
  assert.ok(asked.valid)
  assert.equal(asked.values.leaveTypeId, 'annual')
  for (const [form, input, field] of [
    [leaveRequestForm, { ...leave, leaveTypeId: ' ' }, 'leaveTypeId'],
    [leaveRequestForm, { ...leave, dateTo: '' }, 'dateTo'],
    [leaveRequestForm, { ...leave, portion: 'week' }, 'portion'],
    [periodReopenForm, { reason: ' ' }, 'reason'],
    [rosterReopenForm, { reason: ' ' }, 'reason'],
    [activityRescheduleForm, { dueDate: '' }, 'dueDate'],
  ] as const) {
    const refused = validateForm(form, input)
    assert.ok(!refused.valid)
    assert.deepEqual(
      refused.issues.map((issue) => issue.field),
      [field],
    )
  }
})

test('admin frame: the roster shows the asked week and claims no empty roster', () => {
  const draw = drawn(rosterFrame, rosterPageView)
  const path = '/admin/hr/roster?branchId=north&week=2026-07-08&company=acme'
  const first = draw(path, 'vi')
  readsAsWords(first, 'Lịch ca')
  readsAsWords(draw(path, 'en'), 'Shift roster')
  assert.match(first.content, /value="2026-07-06"/)
  assert.match(first.shown, /Đang tải lịch ca/)
  assert.equal(first.data.picker.branchId, '', 'a branch without a known name is not guessed')
  assert.deepEqual(first.data.picker.scope, { company: 'acme' })
  const last = { picker: { branches: [{ value: 'north', label: 'Bắc' }] } }
  assert.equal(draw(path, 'vi', last).data.picker.branchId, 'north')
  assert.match(draw('/admin/hr/roster', 'vi').shown, /Đang tải lịch ca/)
})

test('admin frame: the monthly sheet and my work say what they are loading', () => {
  const period = drawn(periodFrame, periodPageView)
  const asked = period('/admin/attendance?month=2026-07', 'vi')
  readsAsWords(asked, 'Bảng công tháng')
  assert.match(asked.content, /value="2026-07"/)
  assert.match(asked.shown, /Đang tải bảng công/)
  assert.equal(period('/admin/attendance?month=2026-13', 'en').data.month, '')
  const own = drawn(myWorkFrame, myWorkPageView)('/my/work?result=in', 'en')
  readsAsWords(own, 'My work')
  assert.match(own.shown, /Loading your work/)
  assert.equal(own.data.result, null)
})
