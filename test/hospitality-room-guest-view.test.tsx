import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { messages } from '../packages/faifosuite/src/modules/hospitality_core/messages.ts'
import type {
  RoomBoard,
  RoomBoardPageData,
  RoomGuests,
} from '../packages/faifosuite/src/modules/hospitality_core/screens/housekeeping-rooms/board.ts'
import { roomBoardView } from '../packages/faifosuite/src/modules/hospitality_core/screens/housekeeping-rooms/page.tsx'
import { roomWork } from '../packages/faifosuite/src/modules/hospitality_core/screens/housekeeping-room/components/room-work.tsx'
import { roomPageView } from '../packages/faifosuite/src/modules/hospitality_core/screens/housekeeping-room/page.tsx'
import type { RoomPageData } from '../packages/faifosuite/src/modules/hospitality_core/screens/housekeeping-room/room.ts'
import { roomDialog } from '../packages/faifosuite/src/modules/hospitality_core/screens/room-operations/dialogs.tsx'
import type { RoomWork } from '../packages/faifosuite/src/modules/hospitality_core/screens/room-operations/work.ts'
import { hospitalityRecordBack } from '../packages/faifosuite/src/modules/hospitality_core/screens/scoped-href.ts'

const translate = ((key: string) => messages.en[key.replace('hospitality_core.', '')] ?? key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = () => true
const selected = {
  id: 'r',
  code: '202',
  name: 'Room 202',
  status: 'occupied',
  capacity: 2,
  propertyId: 'p',
  roomTypeId: 'type',
  floorId: null,
  tasks: [],
  block: null,
}
const board = {
  property: { id: 'p', name: 'Hotel', timezone: 'Asia/Ho_Chi_Minh', inspectionRequired: false },
  rows: [selected],
  selected,
  total: 1,
  page: 1,
  pages: 1,
  counts: { state: {} },
  query: { q: '202' },
} as unknown as RoomBoard
const source = new URL('https://hotel.test/admin/hospitality/housekeeping/rooms?company=hotel&q=202&peek=r')
const render = (value: RoomBoard, guests?: RoomGuests, data: Partial<RoomBoardPageData> = {}) =>
  renderToString(
    roomBoardView(
      translate,
      {},
      {
        board: value,
        address: source.pathname + source.search,
        pickers: { property: '', floor: '' },
        scope: { company: 'hotel' },
        errors: [],
        ...(guests ? { guests } : {}),
        ...data,
      },
    ) as never,
  )
const work: RoomWork = {
  room: { id: 'r', code: '203', status: 'available', active: true, version: 3, propertyId: 'p' },
  property: { id: 'p', timezone: 'Asia/Ho_Chi_Minh', inspectionRequired: true },
  blocks: [],
  history: [],
  can: {},
  address: source.pathname + source.search,
  today: '2026-10-30',
  requestKey: 'key',
  errors: [],
}
const dialog = (query: Record<string, string>, value: Partial<RoomWork>) => {
  const url = new URL(source)
  for (const [name, entry] of Object.entries(query)) url.searchParams.set(name, entry)
  return renderToString(
    roomDialog(translate, { ...work, ...value, address: url.pathname + url.search }) as never,
  )
}
const renderRoom = (value: Partial<RoomPageData>) =>
  renderToString(
    roomPageView(
      translate,
      {},
      {
        room: { ...selected, status: 'available', active: true } as unknown as RoomPageData['room'],
        tasks: [],
        timezone: 'Asia/Ho_Chi_Minh',
        address: '/admin/hospitality/housekeeping/rooms/r',
        back: '/admin/hospitality/housekeeping/rooms?q=202',
        errors: [],
        canSetStatus: false,
        canAssign: false,
        ...value,
      },
    ) as never,
  )
test('room preview keeps non-modal public Peek and shows separately authorized guest context and scoped action', () => {
  const html = render(board, {
    partial: false,
    allocations: [
      {
        kind: 'occupied',
        stayId: 'stay',
        reservationId: 'booking',
        code: 'DP-1',
        guestName: 'Nguyễn An',
        checkIn: '2026-10-30T07:00:00Z',
        checkOut: '2026-10-31T05:00:00Z',
        expectedArrivalTime: null,
        action: 'move',
        href: '/admin/hospitality/reservations/booking?company=hotel&dialog=move&returnTo=%2Fadmin%2Fhospitality%2Fhousekeeping%2Frooms%3Fq%3D202%26peek%3Dr',
      },
    ],
  })
  assert.match(html, /data-ui="peek"/)
  assert.doesNotMatch(html, /aria-modal="true"/)
  assert.match(html, /Guests and room allocations/)
  assert.match(html, /Nguyễn An/)
  assert.match(html, /Move guest to another room/)
  assert.match(html, /dialog=move&amp;returnTo=/)
})
test('ordinary housekeeping board carries no guest names or guest actions, while bounded context warns clearly', () => {
  assert.doesNotMatch(render(board), /Guests and room allocations|Move guest to another room|Nguyễn An/)
  assert.match(render(board, { allocations: [], partial: true }), /Showing at most 20/)
})
test('room operation dialogs use inline public fields, keep refused notes and retain the filtered native POST target', () => {
  for (const kind of ['ooo', 'oos']) {
    const html = dialog(
      { dialog: 'block', kind },
      {
        can: { blockRoom: true },
        errors: ['Refused'],
        attempted: { reason: '  draft <reason>  ', backLocal: '16:30' },
      },
    )
    assert.equal((html.match(/data-layout="inline"/g) ?? []).length, 2)
    assert.match(html, /draft &lt;reason&gt;/)
    assert.match(html, /data-unsaved-prompt=/)
    assert.match(html, /data-initial-draft="true"/)
    assert.match(html, /q=202|q=20/)
    assert.match(html, /name="expectedVersion" value="3"/)
    assert.match(html, kind === 'ooo' ? /name="until"/ : /name="backLocal"/)
  }
  assert.match(
    dialog({ dialog: 'fail' }, { room: { ...work.room, status: 'inspection' }, can: { inspectRoom: true } }),
    /data-layout="inline"/,
  )
})
test('legacy room detail has no status or assignment writes without explicit capability, and its public form owns one Surface', () => {
  const room = {
    ...selected,
    status: 'available',
    active: true,
    currentStay: { id: 'legacy-stay', partner: { name: 'PRIVATE_GUEST' } },
  } as unknown as RoomPageData['room']
  assert.doesNotMatch(
    renderRoom({ room }),
    /data-ui="record-form"|record=hospitality.cleaningTask|PRIVATE_GUEST/,
  )
  const html = renderRoom({
    room,
    canSetStatus: true,
    canAssign: true,
    address: '/admin/hospitality/housekeeping/rooms/r?company=hotel&branches=one&lang=en',
    attempted: { note: '  raw <note>  ' },
  })
  assert.equal((html.match(/data-layout="inline"/g) ?? []).length, 2)
  assert.match(html, /raw &lt;note&gt;/)
  assert.match(html, /action="[^"]*company=hotel&amp;branches=one/)
  assert.match(html, /record=hospitality.cleaningTask%3Anew/)
  assert.equal((html.match(/data-ui="surface"/g) ?? []).length, 3)
  const guest = renderRoom({
    guest: {
      name: 'Authorized guest',
      href: '/admin/hospitality/reservations/one?dialog=move',
      move: true,
    },
  })
  assert.match(guest, /Authorized guest/)
  assert.match(guest, /Move guest to another room/)
})
test('the board search sends every company, branch and filter again, and nothing that was open', () => {
  const html = render(board, undefined, {
    address:
      '/admin/hospitality/housekeeping/rooms?companies=one&companies=two&branches=x&branches=y&property=p&state=dirty&q=202&page=2&peek=r&dialog=block&kind=ooo&record=hospitality.room%3Ar',
  })
  const search = html.match(/<form data-ui="list-search".*?<\/form>/s)?.[0] ?? ''
  assert.deepEqual(
    [...search.matchAll(/type="hidden" name="([^"]*)" value="([^"]*)"/g)].map(([, name, value]) => [
      name,
      value,
    ]),
    [
      ['companies', 'one'],
      ['companies', 'two'],
      ['branches', 'x'],
      ['branches', 'y'],
      ['property', 'p'],
      ['state', 'dirty'],
    ],
  )
  assert.match(search, /name="q" value="202"/)
})
test('the board says why a command was refused when the room no longer allows its dialog', () => {
  const refused = (value: Partial<RoomWork>, query: string) =>
    render(board, undefined, {
      errors: ['Refused'],
      work: { ...work, errors: ['Refused'], ...value, address: `${source.pathname}${source.search}${query}` },
    })
  const can = { completeRoomCleaning: true, reopenRoom: true }
  // Another shift has already cleaned the room, so its dialog is gone; or a reopening was refused.
  for (const query of ['&dialog=cleaned', '']) {
    const html = refused({ can }, query)
    assert.doesNotMatch(html, /hospitality-room-ready|room-reopen-confirm/)
    assert.ok(html.includes(String(messages.en['roomOperations.failed'])))
    assert.match(html, /Refused/)
  }
  // A dialog that is still open says it itself, once.
  const open = refused({ can, room: { ...work.room, status: 'dirty' } }, '&dialog=cleaned')
  assert.match(open, /hospitality-room-ready/)
  assert.equal(open.split('Refused').length, 2)
  assert.ok(!open.includes(String(messages.en['roomOperations.failed'])))
  assert.match(render(board, undefined, { errors: ['Refused'] }), /Refused/)
})
test('a task opened from a room leads back to that room and the board behind it', () => {
  const board = '/admin/hospitality/housekeeping/rooms?state=dirty&peek=r'
  const html = renderRoom({
    address: `/admin/hospitality/housekeeping/rooms/r?companies=one&companies=two&status=updated&dialog=block&kind=ooo&returnTo=${encodeURIComponent(board)}`,
    tasks: [
      {
        id: 'task',
        code: 'HK-1',
        state: 'todo',
        taskType: 'checkout',
        priority: 'normal',
        requestedAt: '2026-10-30T02:00:00Z',
      },
    ] as unknown as RoomPageData['tasks'],
  })
  const href = html.match(/href="([^"]*housekeeping\/tasks\/task[^"]*)"/)?.[1]?.replaceAll('&amp;', '&') ?? ''
  const task = new URL(href, 'https://hotel.test')
  assert.deepEqual(task.searchParams.getAll('companies'), ['one', 'two'])
  const back = new URL(hospitalityRecordBack(task.href, '/admin/hospitality/housekeeping'), task)
  assert.equal(back.pathname, '/admin/hospitality/housekeeping/rooms/r')
  assert.equal(back.searchParams.get('returnTo'), board)
  assert.deepEqual(back.searchParams.getAll('companies'), ['one', 'two'])
  for (const name of ['status', 'dialog', 'kind']) assert.equal(back.searchParams.has(name), false, name)
})
test('a refused room form says why instead of repeating the last success', () => {
  const html = renderRoom({ status: 'updated', errors: ['Refused'] })
  assert.match(html, /Refused/)
  assert.ok(!html.includes(String(messages.en['housekeeping.rooms.feedback.updated'])))
})
test('a guest move may return to the operational room record while current execution scope stays authoritative', () => {
  const target = '/admin/hospitality/housekeeping/rooms/room?company=other&q=202'
  const back = new URL(
    hospitalityRecordBack(
      `https://hotel.test/admin/hospitality/reservations/one?company=hotel&branches=visible&lang=en&returnTo=${encodeURIComponent(target)}`,
      '/admin/hospitality/reservations',
    ),
    'https://hotel.test',
  )
  assert.equal(back.pathname, '/admin/hospitality/housekeeping/rooms/room')
  assert.equal(back.searchParams.get('q'), '202')
  assert.equal(back.searchParams.get('company'), 'hotel')
  assert.equal(back.searchParams.get('branches'), 'visible')
})
test('room suspension times and history use the property timezone and an inclusive final date', () => {
  const block = {
    id: 'block',
    kind: 'oos',
    dateFrom: '2026-10-30',
    dateTo: '2026-10-31',
    plannedBackAt: '2026-10-30T16:30:00Z',
    reason: 'Maintenance',
  }
  const suspended: RoomWork = {
    ...work,
    room: { ...work.room, status: 'maintenance', version: 4 },
    blocks: [block],
    history: [
      {
        id: 'event',
        action: 'room-block',
        actorId: 'internal-actor',
        actorName: 'Named operator',
        occurredAt: '2026-10-30T16:30:00Z',
        details: {},
      },
    ],
  }
  const html = roomWork(translate, suspended)
    .map((section) => renderToString(section as never))
    .join('')
  assert.match(html, /11:30\s*PM/)
  assert.ok(!html.includes('2026-10-31'))
  assert.ok(!html.includes('T16:30:00Z'))
  assert.match(html, /Named operator/)
  assert.ok(!html.includes('internal-actor'))
  const selectedRoom = { ...selected, status: 'maintenance', block } as unknown as RoomBoard['selected']
  const page = render({ ...board, selected: selectedRoom })
  assert.match(page, /11:30\s*PM/)
  assert.ok(!page.includes('T16:30:00Z'))
})
test('legacy room task history prefers the referenced staff display name without exposing an internal identifier', () => {
  const tasks = [
    {
      id: 'task',
      code: 'HK-1',
      propertyId: 'p',
      roomId: 'r',
      taskType: 'daily_clean',
      priority: 'normal',
      state: 'todo',
      requestedAt: '2026-10-30T00:00:00Z',
      assigneeId: 'internal-staff',
      assigneeName: 'Named attendant',
    },
  ]
  const html = renderRoom({ tasks: tasks as unknown as RoomPageData['tasks'] })
  assert.match(html, /Named attendant/)
  assert.ok(!html.includes('internal-staff'))
})
