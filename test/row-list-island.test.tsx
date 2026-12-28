// The collection islands (ui/client/row-list-island.tsx): the server renders the frame's
// loading state and the first client render is the same markup; the islands follow the
// list's links in place with one read each, push per decision and replace for a correction,
// Back reads the URL without writing it, and every state the read can end in is shown.

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderIsland, renderToString } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import type { SearchFilterConfig } from 'faifo-design'
import {
  ROW_LIST_KEY,
  ROW_LIST_SHOWN_EVENT,
  rowList,
  rowListControls,
  rowListBarHref,
  rowListFooter,
  rowListHeader,
  rowListHref,
  type RowListProps,
  type RowListShown,
} from '../packages/faifosuite/src/ui/client/row-list-island.tsx'
import { rowListLabels } from '../packages/faifosuite/src/modules/backend/row-list-islands.ts'
import type { RowListAnswer } from '../packages/faifosuite/src/modules/backend/row-list-read.ts'
import { messages } from '../packages/faifosuite/src/modules/backend/messages.ts'
import { searchFilterLabels } from '../packages/faifosuite/src/modules/backend/search-filter.ts'
import { rowListHarness, settled, shownRows } from './helpers/row-list-harness.ts'
import { changeCompany } from './helpers/change-company.ts'
import { orderListProps } from '../packages/faifosuite/src/modules/purchase_backend/screens/orders/props.ts'
import { vendorPriceListProps } from '../packages/faifosuite/src/modules/purchase_backend/screens/vendor-prices/props.ts'

const translate = ((key: string) => {
  const message = messages.vi![key.replace(/^backend\./, '')]
  return typeof message === 'string' ? message : key
}) as Translator
translate.locale = 'vi'
translate.has = () => true
translate.resolves = () => true

const PEOPLE = '/admin/people'
const people = [
  { id: 'a', name: 'An', active: true },
  { id: 'b', name: 'Bình', active: true },
  { id: 'c', name: 'Chi', active: true },
  { id: 'd', name: 'Dũng', active: false },
]

const peopleProps = (href: string, extra: Partial<RowListProps> = {}): RowListProps => ({
  read: '/admin/people/read',
  href,
  marker: 'people-list',
  lang: 'vi',
  columns: [
    {
      key: 'name',
      label: 'Tên',
      priority: 'primary',
      format: { kind: 'text', field: 'name' },
      sortKey: 'name',
    },
    {
      key: 'state',
      label: 'Trạng thái',
      format: {
        kind: 'status',
        field: 'state',
        tones: {
          on: { label: 'Đang làm', tone: 'positive' },
          off: { label: 'Đã nghỉ', tone: 'neutral' },
        },
      },
    },
  ],
  labels: rowListLabels(translate, {
    empty: 'Chưa có ai',
    emptyHint: 'Thêm người đầu tiên.',
    announce: '{from}–{to} trên {total} người',
    announceNone: 'Không có ai',
    create: 'Thêm người',
  }),
  controls: {
    kind: 'search',
    label: 'Tìm người',
    placeholder: 'Tìm theo tên',
    submitLabel: 'Tìm',
    facets: {
      param: 'archived',
      label: 'Trạng thái',
      options: [
        { id: 'active', value: null, label: 'Đang làm' },
        { id: 'all', value: '1', label: 'Gồm đã nghỉ' },
      ],
    },
  },
  open: { kind: 'page', path: '/admin/people/{id}', returnPath: PEOPLE },
  createHref: '/admin/people/new',
  chooseColumns: true,
  ...extra,
})

/** A stand-in for the read: two people a page, a page past the end clamped to the last. */
const peopleAnswer = (href: string, everyone = people): RowListAnswer => {
  const url = new URL(href, 'http://ket.local')
  const q = url.searchParams.get('q') ?? ''
  const found = everyone.filter((person) => person.name.toLowerCase().includes(q.toLowerCase()))
  const rows = found.filter((person) => url.searchParams.get('archived') === '1' || person.active)
  const pages = Math.max(1, Math.ceil(rows.length / 2))
  const page = Math.min(Math.max(1, Number(url.searchParams.get('page') ?? 1)), pages)
  const at = (target: number) => rowListHref(href, { page: target > 1 ? String(target) : null })
  return {
    query: { q, page },
    href: at(page),
    total: rows.length,
    page,
    pages,
    pageSize: 2,
    rows: rows
      .slice((page - 1) * 2, page * 2)
      .map((person) => ({ id: person.id, name: person.name, state: person.active ? 'on' : 'off' })),
    groups: null,
    counts: { active: found.filter((person) => person.active).length, all: found.length },
    isEmpty: everyone.length === 0,
    sort: { name: rowListHref(href, { sort: 'name:desc' }) },
    sorted: { key: 'name', dir: 'asc' },
    previous: page > 1 ? at(page - 1) : null,
    next: page < pages ? at(page + 1) : null,
    clear: PEOPLE,
  }
}

const PARTS = {
  controls: ['backend.row-list-controls', rowListControls],
  body: ['backend.row-list', rowList],
  footer: ['backend.row-list-footer', rowListFooter],
} as const

test('collection islands: the server renders the loading state only, and the first client render is the same markup', () => {
  for (const href of [PEOPLE, `${PEOPLE}?q=An&archived=1`, `${PEOPLE}?page=2&columns=name&lang=en`]) {
    for (const part of Object.keys(PARTS) as Array<keyof typeof PARTS>) {
      const [name, controller] = PARTS[part]
      const server = renderIsland(name, controller, peopleProps(href), { tag: 'div', key: ROW_LIST_KEY })
      const client = renderToString(controller(peopleProps(href)).view())
      assert.ok(server.includes(client), `${part} ${href}`)
      assert.doesNotMatch(server, /data-key="\{/, 'keyed by the read and the URL, not by every prop')
    }
  }
  const body = renderIsland('backend.row-list', rowList, peopleProps(PEOPLE), {
    tag: 'div',
    key: ROW_LIST_KEY,
  })
  assert.match(body, /data-people-list="true" aria-busy="true"/)
  assert.match(body, /data-ui="ft-placeholder"/)
  assert.doesNotMatch(
    body,
    /data-ui="ft-row"(?: class="[^"]*")? data-row="(?!loading-)/,
    'placeholders, no rows',
  )
  const controls = renderToString(rowListControls(peopleProps(`${PEOPLE}?q=An`)).view())
  assert.match(
    controls,
    /data-ui="list-search-input"(?: class="[^"]*")? id="people-list-search"[^>]*value="An"/,
  )
  // The counts are not known before the first read; a choice shows none rather than a guess.
  assert.doesNotMatch(controls, /data-ui="list-facet-count"/)
})

test('collection islands: links push, a clamped page replaces, Back reads the URL and writes nothing', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, PEOPLE)
  await settled()
  assert.deepEqual(list.reads, [PEOPLE], 'one read serves all three islands')
  assert.deepEqual(shownRows(list.html()), ['a', 'b'])
  assert.match(list.html(), /aria-busy="false"/)
  assert.match(list.html(), /1–2 trên 3 người/, 'the live region announces the range')
  assert.match(list.html(), /data-people-list-footer="true">[\s\S]*?href="\/admin\/people\?page=2"/)

  assert.equal(list.click(`${PEOPLE}?page=2`), true)
  await settled()
  assert.deepEqual(list.writes, [['push', `${PEOPLE}?page=2`]])
  assert.deepEqual(shownRows(list.html()), ['c'])

  // A page past the end comes back clamped: the URL is corrected without a new entry.
  assert.equal(list.click(`${PEOPLE}?page=9`), true)
  await settled()
  assert.deepEqual(list.writes.slice(1), [
    ['push', `${PEOPLE}?page=9`],
    ['replace', `${PEOPLE}?page=2`],
  ])
  assert.equal(list.entries().length, 3)

  // Back: the island takes the entry from the shell, shows the page it read before at once,
  // reads it again behind it, and writes no history.
  const written = list.writes.length
  let release: (() => void) | undefined
  list.reply(
    (href) =>
      new Promise((resolve) => {
        release = () => resolve(Response.json({ ok: true, value: peopleAnswer(href) }))
      }),
  )
  assert.equal(list.back(2), true)
  assert.deepEqual(shownRows(list.html()), ['a', 'b'])
  release!()
  await settled()
  assert.equal(list.writes.length, written, 'popstate never writes')
  assert.equal(list.reads.at(-1), PEOPLE)

  // Another page, a record over the list and another origin are the shell's to follow.
  assert.equal(list.click('/admin/other'), false)
  assert.equal(list.click(`${PEOPLE}?record=people.person:a`), false)
  assert.equal(list.click('https://example.test/admin/people?page=2'), false)
  // A followed link still bubbles, so an open menu or popover closes.
  assert.equal(list.click(`${PEOPLE}?archived=1`), true)
  assert.equal(list.bubbled(), true)
})

test('collection islands: the links beside the title follow the query the reader set', async (t) => {
  const withLinks = (href: string) =>
    peopleProps(href, {
      headerLinks: [
        { label: 'Chính sách', over: { policy: '1', invalid: null } },
        { label: 'Thêm người', variant: 'primary', page: '/admin/people/new?lang=vi' },
      ],
    })
  const server = renderIsland('backend.row-list-header', rowListHeader, withLinks(PEOPLE), {
    tag: 'div',
    key: ROW_LIST_KEY,
  })
  assert.ok(server.includes(renderToString(rowListHeader(withLinks(PEOPLE)).view())))
  const list = rowListHarness(t, withLinks, peopleAnswer, `${PEOPLE}?invalid=templateId`)
  await settled()
  assert.match(list.html(), /href="\/admin\/people\?policy=1"/, 'null drops a parameter')
  list.click(`${PEOPLE}?archived=1&page=2`)
  await settled()
  assert.match(list.html(), /href="\/admin\/people\?archived=1&amp;page=2&amp;policy=1"/)
  assert.match(
    list.html(),
    /href="\/admin\/people\/new\?lang=vi&amp;returnTo=%2Fadmin%2Fpeople%3Farchived%3D1%26page%3D2"/,
  )
})

test('collection islands: an empty list creates through the main header link, with the query shown', async (t) => {
  const create = (html: string) =>
    /href="(\/admin\/people\/new[^"]*)"[^>]*>(?:<[^>]*>)*Thêm người đầu/.exec(html)?.[1]
  const props = (href: string) => {
    const base = peopleProps(href, {
      createHref: null,
      headerLinks: [{ label: 'Thêm người', variant: 'primary', page: '/admin/people/new?lang=vi' }],
    })
    return { ...base, labels: { ...base.labels, create: 'Thêm người đầu' } }
  }
  const list = rowListHarness(t, props, (href) => peopleAnswer(href, []), `${PEOPLE}?archived=1`)
  await settled()
  assert.equal(
    create(list.html()),
    '/admin/people/new?lang=vi&amp;returnTo=%2Fadmin%2Fpeople%3Farchived%3D1',
    list.html(),
  )
  list.click(PEOPLE)
  await settled()
  assert.equal(create(list.html()), '/admin/people/new?lang=vi&amp;returnTo=%2Fadmin%2Fpeople')
})

test('collection islands: typing narrows after a pause; the first pause pushes, later ones replace', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, PEOPLE)
  await settled()
  list.type('people-list-search', 'B')
  list.type('people-list-search', 'Bì')
  await new Promise((resolve) => setTimeout(resolve, 300))
  await settled()
  assert.deepEqual(list.writes, [['push', `${PEOPLE}?q=B%C3%AC`]], 'one read per pause, not per key')
  assert.deepEqual(shownRows(list.html()), ['b'])
  list.type('people-list-search', 'Bình')
  await new Promise((resolve) => setTimeout(resolve, 300))
  await settled()
  assert.deepEqual(list.writes.at(-1), ['replace', `${PEOPLE}?q=B%C3%ACnh`])
  assert.equal(list.entries().length, 2, 'Back returns to the list as it was before the search')
  // Clearing the field is a search too, and it drops `q` from the URL.
  list.type('people-list-search', '')
  await new Promise((resolve) => setTimeout(resolve, 300))
  await settled()
  assert.deepEqual(list.writes.at(-1), ['replace', PEOPLE])
})

test('collection islands: a query that came from a link or from Back is the one the field shows', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, PEOPLE)
  await settled()
  const field = list.field('people-list-search')
  field.value = 'Bình'
  list.type('people-list-search', 'Bình')
  await new Promise((resolve) => setTimeout(resolve, 300))
  await settled()
  assert.equal(field.value, 'Bình', 'what the reader typed is left alone')
  list.click(PEOPLE)
  assert.equal(field.value, '', 'clearing the filters empties the field')
  await settled()
  list.back()
  assert.equal(field.value, 'Bình', 'Back brings the search back into the field')
})

test('collection islands: a status choice shows the counts of the same search, and drops them after a failure', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, `${PEOPLE}?q=n`)
  await settled()
  const facets = () =>
    [...list.html().matchAll(/<a data-ui="list-facet"[\s\S]*?<\/a>/g)].map((match) =>
      match[0].replace(/<!--k\[?-->/g, ''),
    )
  const [active, all] = facets()
  assert.match(active!, /aria-current="page"/)
  assert.match(active!, /Đang làm<\/span><span data-ui="list-facet-count"(?: class="[^"]*")?>2</)
  assert.match(all!, /href="\/admin\/people\?q=n&amp;archived=1"/)
  assert.match(all!, /Gồm đã nghỉ<\/span><span data-ui="list-facet-count"(?: class="[^"]*")?>3</)
  list.reply(async () => new Response('{}', { status: 500 }))
  list.click(`${PEOPLE}?q=n&archived=1`)
  await settled()
  await settled()
  assert.doesNotMatch(list.html(), /data-ui="list-facet-count"/, 'a stale count would read as current')
})

test('collection islands: a slow read dims the rows on screen; the skeleton is for the first load only', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, PEOPLE)
  await settled()
  let release: (() => void) | undefined
  list.reply(
    (href) =>
      new Promise((resolve) => {
        release = () => resolve(Response.json({ ok: true, value: peopleAnswer(href) }))
      }),
  )
  list.click(`${PEOPLE}?page=2`)
  await new Promise((resolve) => setTimeout(resolve, 60))
  assert.deepEqual(shownRows(list.html()), ['a', 'b'], 'the previous rows stay')
  assert.doesNotMatch(list.html(), /data-busy="true"/, 'a quick read does not flash')
  await new Promise((resolve) => setTimeout(resolve, 200))
  assert.match(list.html(), /data-ui="faifo-table"[^>]*data-busy="true"/)
  assert.doesNotMatch(list.html(), /data-ui="ft-placeholder"/)
  release!()
  await settled()
  assert.deepEqual(shownRows(list.html()), ['c'])
  assert.doesNotMatch(list.html(), /data-busy="true"/)
})

test('collection islands: no row of the company before stays while the list reads again or after it fails', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, PEOPLE)
  // The skeleton draws rows of its own.
  const rows = () => shownRows(list.html()).filter((id) => !id?.startsWith('loading-'))
  await settled()
  assert.deepEqual(rows(), ['a', 'b'])
  const shown: string[] = []
  document.addEventListener(ROW_LIST_SHOWN_EVENT, (event) =>
    shown.push((event as CustomEvent<RowListShown>).detail.state),
  )
  const pending: Array<(failed?: boolean) => void> = []
  list.reply(
    (href) =>
      new Promise((resolve, reject) =>
        pending.push((failed) =>
          failed
            ? reject(new Error('offline'))
            : resolve(Response.json({ ok: true, value: peopleAnswer(href) })),
        ),
      ),
  )
  // Changed during the read: the rows on screen go with the answer that is dropped.
  list.click(`${PEOPLE}?page=2`)
  assert.deepEqual(rows(), ['a', 'b'])
  changeCompany()
  pending.shift()!()
  await settled()
  assert.deepEqual(rows(), [])
  assert.match(list.html(), /data-ui="ft-placeholder"/)
  assert.equal(shown.at(-1), 'dropped', 'what follows the list is told')
  pending.shift()!()
  await settled()
  assert.deepEqual(rows(), ['c'])

  // Changed before a read that fails: the rows do not stay beside the failure.
  changeCompany()
  list.back()
  assert.deepEqual(rows(), [], 'nor does the page read before come back from memory')
  pending.shift()!(true)
  await settled()
  assert.deepEqual(rows(), [])
})

test('collection islands: the rows do nothing from the moment a query is chosen until its rows are here', async (t) => {
  const selection = { formId: 'people-bulk' }
  const list = rowListHarness(t, (href) => peopleProps(href, { selection }), peopleAnswer, PEOPLE)
  await settled()
  const submit = () => {
    const event = new Event('submit', { cancelable: true, bubbles: true })
    Object.defineProperty(event, 'target', { value: { id: selection.formId } })
    list.document.dispatchEvent(event)
    return event.defaultPrevented
  }
  assert.equal(submit(), false, 'the rows on screen answer the query')
  list.reply(async () => new Response('{}', { status: 500 }))
  list.click(`${PEOPLE}?archived=1`)
  const asked = list.location()
  assert.deepEqual(shownRows(list.html()), ['a', 'b'], 'the table stays while its query changes')
  assert.equal(list.click(`${PEOPLE}/a`, { row: 'a' }), true, 'a row does not open')
  assert.equal(list.click(`${PEOPLE}?page=2`), true)
  assert.equal(list.location(), asked, 'the old pager and headers do not undo the new query')
  assert.equal(submit(), true, 'nothing is posted for the rows checked before')
  await settled()
  await settled()
  assert.match(list.html(), /id="people-list-retry"/)
  assert.equal(list.click(`${PEOPLE}/a`, { row: 'a' }), true, 'a failed read leaves the old rows held')
  list.reply(async (href) => Response.json({ ok: true, value: peopleAnswer(href) }))
  list.retry('people-list-retry')
  await settled()
  assert.equal(list.click(`${PEOPLE}/a`, { row: 'a' }), false, 'the row opens once it answers the query')
  assert.equal(submit(), false)
  // A page read before is on screen at once, so nothing waits.
  list.back()
  assert.equal(list.location(), PEOPLE)
  assert.equal(list.click(`${PEOPLE}/a`, { row: 'a' }), false)
})

test('collection islands: a list that says why keeps its old rows open meanwhile', async (t) => {
  const list = rowListHarness(
    t,
    (href) => peopleProps(href, { openWhileStale: 'a row is the same person whatever was searched' }),
    peopleAnswer,
    PEOPLE,
  )
  await settled()
  list.reply(() => new Promise(() => {}))
  list.click(`${PEOPLE}?archived=1`)
  assert.equal(list.click(`${PEOPLE}/a`, { row: 'a' }), false)
})

test('collection islands: Enter ends a run of typing, so Back returns to the search before', async (t) => {
  const list = rowListHarness(t, (href) => peopleProps(href), peopleAnswer, PEOPLE)
  await settled()
  const pause = () => new Promise((resolve) => setTimeout(resolve, 320))
  const field = list.field('people-list-search')
  const type = (value: string) => {
    field.value = value
    list.type('people-list-search', value)
  }
  const start = list.entries().length
  type('A')
  await pause()
  type('An')
  assert.equal(list.submit('people-list-search', 'An'), true)
  await settled()
  type('An B')
  await pause()
  type('An Bi')
  list.submit('people-list-search', 'An Bi')
  await settled()
  assert.equal(list.entries().length, start + 2, 'two searches are two entries, however they were typed')
  list.back()
  assert.equal(list.location(), `${PEOPLE}?q=An`)
  assert.equal(field.value, 'An')
  list.back()
  assert.equal(list.location(), PEOPLE)
  assert.equal(field.value, '')
})

test('collection islands: groups that do not fit one page are paged in the footer', () => {
  const footer = (groupPager: RowListAnswer['groupPager']) =>
    renderToString(
      rowListFooter({
        ...peopleProps(PEOPLE),
        initial: { ...peopleAnswer(PEOPLE), rows: [], groups: [], groupPager },
      }).view(),
    )
  const paged = footer({
    label: 'Nhóm 1–50',
    previous: null,
    next: `${PEOPLE}?group=name&groupPage=%5B%5D%3A2`,
  })
  assert.match(paged, /Nhóm 1–50/)
  assert.match(paged, /href="\/admin\/people\?group=name&(amp;)?groupPage=%5B%5D%3A2"/)
  assert.doesNotMatch(footer(null), /<a /, 'one page of groups has no pager')
})

test('collection islands: text typed just before Back does not move the list', async (t) => {
  const list = rowListHarness(t, (href) => peopleProps(href), peopleAnswer, PEOPLE)
  await settled()
  const field = list.field('people-list-search')
  list.click(`${PEOPLE}?page=2`)
  await settled()
  field.value = 'An'
  list.type('people-list-search', 'An')
  list.back()
  assert.equal(field.value, '', 'the field shows the query in force')
  await new Promise((resolve) => setTimeout(resolve, 320))
  assert.equal(list.location(), PEOPLE, 'the pause that was running asks for nothing')
  // Typing again still searches.
  field.value = 'Chi'
  list.type('people-list-search', 'Chi')
  await new Promise((resolve) => setTimeout(resolve, 320))
  assert.equal(list.location(), `${PEOPLE}?q=Chi`)
  assert.deepEqual(shownRows(list.html()), ['c'])
})

test('collection islands: a pending search does not take the address back from a record opened beside the list', async (t) => {
  const list = rowListHarness(t, (href) => peopleProps(href), peopleAnswer, PEOPLE)
  await settled()
  const field = list.field('people-list-search')
  const create = `${PEOPLE}?record=people.person%3Anew`
  const { history } = globalThis as unknown as { history: History }
  const typed = () => {
    field.value = 'An'
    list.type('people-list-search', 'An')
  }
  typed()
  assert.equal(list.clickBeside(create), false, "the create link is the shell's to follow")
  assert.equal(field.value, '', 'the field shows the query in force')
  history.pushState(null, '', create)
  await new Promise((resolve) => setTimeout(resolve, 320))
  assert.equal(list.location(), create)
  assert.equal(list.back(), true)
  assert.equal(list.location(), PEOPLE)
  // A record opened by anything but a link: the pause runs out over it and asks for nothing.
  typed()
  history.pushState(null, '', create)
  await new Promise((resolve) => setTimeout(resolve, 320))
  assert.equal(list.location(), create)
  assert.equal(field.value, '')
  assert.deepEqual(list.reads, [PEOPLE])
})

test('collection islands: a list shows a query it read before at once, until a record changes', async (t) => {
  const list = rowListHarness(t, (href) => peopleProps(href), peopleAnswer, PEOPLE)
  await settled()
  list.click(`${PEOPLE}?page=2`)
  await settled()
  assert.deepEqual(shownRows(list.html()), ['c'])
  // Reads wait from here on, so what shows was kept.
  list.reply(() => new Promise<Response>(() => {}))
  list.back()
  assert.deepEqual(shownRows(list.html()), ['a', 'b'])
  list.document.dispatchEvent(new CustomEvent('faifo:records-changed', { cancelable: true }))
  list.click(`${PEOPLE}?page=2`)
  assert.deepEqual(
    shownRows(list.html()),
    ['a', 'b'],
    'page 2 was read before the change, so it is not shown',
  )
})

test('collection islands: a failed, offline or refused read says so; retry and the connection coming back read again', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, PEOPLE)
  await settled()
  list.reply(async () => new Response('{}', { status: 500 }))
  list.click(`${PEOPLE}?page=2`)
  await settled()
  await settled()
  assert.match(list.html(), /data-ui="notice"[^>]*data-tone="danger"[\s\S]*?Không tải được danh sách/)
  assert.match(list.html(), /id="people-list-retry"/)
  assert.deepEqual(shownRows(list.html()), ['a', 'b'], 'the last answer stays on screen')
  list.reply(async (href) => Response.json({ ok: true, value: peopleAnswer(href) }))
  assert.equal(list.retry('people-list-retry'), true)
  await settled()
  assert.deepEqual(shownRows(list.html()), ['c'])
  assert.doesNotMatch(list.html(), /data-ui="notice"/)

  list.online.onLine = false
  list.reply(async () => {
    throw new TypeError('network')
  })
  list.click(PEOPLE)
  await settled()
  await settled()
  assert.match(list.html(), /data-tone="warning"[\s\S]*?Mất kết nối mạng/)
  list.online.onLine = true
  list.reply(async (href) => Response.json({ ok: true, value: peopleAnswer(href) }))
  const before = list.reads.length
  list.window.dispatchEvent(new Event('online'))
  await settled()
  assert.equal(list.reads.length, before + 1, 'back online, the list reads itself again')
  assert.deepEqual(shownRows(list.html()), ['a', 'b'])

  list.reply(async () => new Response('{}', { status: 403 }))
  list.click(`${PEOPLE}?archived=1`)
  await settled()
  await settled()
  assert.match(
    list.html(),
    /data-ui="empty"(?: class="[^"]*")? data-visual="locked"[\s\S]*?Bạn không có quyền xem danh sách này/,
  )
  assert.deepEqual(shownRows(list.html()), [], 'a refused reader is shown no rows')
})

test('collection islands: nothing recorded yet invites the first one; nothing matching offers to clear the filters', async (t) => {
  const empty = rowListHarness(t, peopleProps, (href) => peopleAnswer(href, []), PEOPLE)
  await settled()
  assert.match(empty.html(), /data-visual="start"[\s\S]*?Chưa có ai[\s\S]*?href="\/admin\/people\/new"/)
  assert.match(empty.html(), /Không có ai/, 'the live region says there is nothing')
})

test('collection islands: a search that matches nothing names it and clears back to the whole list', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, `${PEOPLE}?q=zzz`)
  await settled()
  assert.match(list.html(), /data-visual="search"[\s\S]*?Không có kết quả phù hợp/)
  assert.match(list.html(), /Không tìm thấy kết quả cho “zzz”/)
  assert.match(list.html(), /href="\/admin\/people"[^>]*>[\s\S]*?Xoá bộ lọc/)
  assert.doesNotMatch(list.html(), /href="\/admin\/people\/new"/, 'creating is not the answer to a search')
})

test('collection islands: a saved record is read again here, not by the shell', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, PEOPLE)
  await settled()
  const before = list.reads.length
  const saved = new CustomEvent('faifo:records-changed', {
    cancelable: true,
    detail: { kind: 'x', ids: ['a'] },
  })
  list.document.dispatchEvent(saved)
  assert.equal(saved.defaultPrevented, true, 'the shell leaves the content slot alone')
  await settled()
  assert.equal(list.reads.length, before + 1)
})

test('collection islands: what the list shows is announced for the parts of the page that follow it', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, PEOPLE)
  let shown: Array<[string, string | undefined]> = []
  list.document.addEventListener(ROW_LIST_SHOWN_EVENT, (event) => {
    const { marker, state, answer } = (event as CustomEvent<RowListShown>).detail
    assert.equal(marker, 'people-list')
    shown.push([state, answer?.href])
  })
  const since = () => {
    const seen = shown
    shown = []
    return seen
  }
  const archived = `${PEOPLE}?archived=1`
  await settled()
  assert.deepEqual(since(), [['current', PEOPLE]])
  list.click(archived)
  assert.deepEqual(since(), [['stale', PEOPLE]], 'at once, before the read answers')
  await settled()
  assert.deepEqual(since(), [['current', archived]])
  // Back shows the page read before at once, then reads it again.
  list.back()
  assert.deepEqual(since(), [['current', PEOPLE]])
  await settled()
  assert.deepEqual(since(), [['current', PEOPLE]])
  list.reply(async () => new Response('{}', { status: 500 }))
  list.click(`${PEOPLE}?page=2`)
  await settled()
  await settled()
  assert.deepEqual(
    new Set(since().map(String)),
    new Set([`stale,${PEOPLE}`]),
    'a failed read answers nothing',
  )
  list.reply(async () => new Response('{}', { status: 403 }))
  list.retry('people-list-retry')
  await settled()
  await settled()
  assert.deepEqual(since().at(-1), ['denied', undefined])
  // Back to a page read while it was allowed asks again; what was read then does not return.
  list.back()
  assert.match(list.html(), /data-row="loading-0"/)
  assert.doesNotMatch(list.html(), /data-row="a"/)
  await settled()
  await settled()
  assert.deepEqual(new Set(since().map(String)), new Set(['denied,']))
  list.reply(async (href) => Response.json({ ok: true, value: peopleAnswer(href) }))
  list.click(archived)
  await settled()
  assert.deepEqual(since().at(-1), ['current', archived])
})

test('collection islands: a row opens its page with the way back at that row', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, `${PEOPLE}?q=n`)
  await settled()
  assert.match(
    list.html(),
    /data-ui="ft-row-link"[^>]*href="\/admin\/people\/a\?returnTo=%2Fadmin%2Fpeople%3Fq%3Dn%23row%3Da"/,
  )
  // Following it leaves the list to the shell, and this entry now names the row for Back.
  assert.equal(
    list.click('/admin/people/a?returnTo=%2Fadmin%2Fpeople%3Fq%3Dn%23row%3Da', { row: 'a' }),
    false,
  )
  assert.equal(list.hash(), '#row=a')
})

test('collection islands: coming back to a row marks it current', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, `${PEOPLE}?q=n#row=b`)
  await settled()
  await settled()
  assert.match(
    list.html(),
    /data-ui="ft-row"(?: class="[^"]*")? data-row="b"[^>]*data-current="true"|data-row="b"[^>]*aria-current="true"/,
  )
})

test('collection islands: mounted before the shell moves the address, the list is the one the server rendered', async (t) => {
  // The shell renders the next page, then pushes its address: the old page's address is no query of this list,
  // and the row its fragment names is another list's.
  const list = rowListHarness(
    t,
    peopleProps,
    peopleAnswer,
    '/admin/people/a?returnTo=x#row=b',
    `${PEOPLE}?q=n`,
  )
  await settled()
  assert.deepEqual(list.reads, [`${PEOPLE}?q=n`])
  assert.doesNotMatch(list.html(), /data-current="true"/)
})

test('collection islands: the columns after the first can be hidden, and the choice is a link', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, `${PEOPLE}?columns=name`)
  await settled()
  assert.match(list.html(), /data-col="name"/)
  assert.doesNotMatch(list.html(), /data-col="state"/)
  assert.match(list.html(), /href="\/admin\/people\?columns=name%2Cstate"/)
  assert.equal(list.click(`${PEOPLE}?columns=name%2Cstate`), true)
  await settled()
  assert.match(list.html(), /data-col="state"[\s\S]*?Đang làm/)
})

test('collection islands: an optional column waits for the reader or for the query that calls for it', async (t) => {
  const props = (href: string) => {
    const base = peopleProps(href)
    return peopleProps(href, {
      columns: base.columns.map((column) =>
        column.key === 'state' ? { ...column, optional: true } : column,
      ),
    })
  }
  const answer = (href: string) => ({
    ...peopleAnswer(href),
    ...(href.includes('archived=1') ? { columns: ['name', 'state'] } : {}),
  })
  const list = rowListHarness(t, props, answer, PEOPLE)
  await settled()
  assert.doesNotMatch(list.html(), /data-col="state"/)
  list.click(`${PEOPLE}?archived=1`)
  await settled()
  assert.match(list.html(), /data-col="state"/, 'the query calls for it')
  list.click(`${PEOPLE}?archived=1&columns=name`)
  await settled()
  assert.doesNotMatch(list.html(), /data-col="state"/, 'the reader has the last word')
})

test('collection islands: a bar that names no function writes its query as the server reads it', () => {
  const input = {
    query: ' hoa ',
    facets: [],
    filters: ['preset:posted', 'preset:mine', 'archived'],
    groupBy: ['branch', 'date:month'],
    favoriteId: null,
    customFilters: [],
  }
  const href = rowListBarHref(`${PEOPLE}?lang=vi&columns=name&q=old&preset=draft&sort=name:asc&page=3`, input)
  const url = new URL(href, 'http://ket.local')
  assert.deepEqual(
    [...url.searchParams],
    [
      ['lang', 'vi'],
      ['columns', 'name'],
      ['sort', 'name:asc'],
      ['q', 'hoa'],
      ['preset', 'posted'],
      ['preset', 'mine'],
      ['archived', '1'],
      ['group', 'branch'],
      ['group', 'date:month'],
    ],
  )
  assert.equal(
    rowListBarHref(href, { ...input, query: '', filters: [], groupBy: [] }),
    `${PEOPLE}?lang=vi&columns=name&sort=name%3Aasc`,
  )
})

test('collection islands: a sortable header says what following it does', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, PEOPLE)
  await settled()
  assert.match(
    list.html(),
    /href="\/admin\/people\?sort=name%3Adesc"[^>]*aria-label="Tên, sắp xếp giảm dần"|aria-label="Tên, sắp xếp giảm dần"[^>]*href="\/admin\/people\?sort=name%3Adesc"/,
  )
})

const ROLES = '/admin/kinds'
const bar: SearchFilterConfig = {
  name: 'kinds-filter',
  applyOnInput: true,
  query: '',
  facets: [],
  filters: [{ id: 'preset:managed', label: 'Có sẵn', active: false, group: 'mode' }],
  groupBy: [],
  favorites: [],
  customFilterFields: [],
  customFilters: [],
  labels: searchFilterLabels(translate),
  manager: {
    applyFunction: 'kinds.applySearchFilter',
    bodyId: 'kinds-list',
    applyInput: { listKey: 'kinds', returnTo: ROLES },
  },
}
const kindsProps = (href: string): RowListProps => ({
  ...peopleProps(href),
  read: '/admin/kinds/read',
  marker: 'kinds-list',
  controls: { kind: 'bar', config: bar },
  open: { kind: 'record', record: 'kinds.kind', tab: 'rule' },
  pin: ['screen'],
})
const kindsAnswer = (href: string): RowListAnswer => {
  const answer = peopleAnswer(href)
  const q = new URL(href, 'http://ket.local').searchParams.get('q') ?? ''
  return { ...answer, search: { ...bar, query: q } }
}

test('collection islands: a row opens its record over the list, which the shell owns', async (t) => {
  const list = rowListHarness(
    t,
    kindsProps,
    kindsAnswer,
    `${ROLES}?screen=kinds&q=n&record=kinds.kind:a&tab=rule`,
  )
  await settled()
  // The record open when the page loaded is not part of the list's query.
  assert.deepEqual(list.reads, [`${ROLES}?screen=kinds&q=n`])
  assert.match(
    list.html(),
    /data-ui="ft-row-link"[^>]*href="\/admin\/kinds\?screen=kinds&amp;q=n&amp;record=kinds\.kind%3Ab&amp;tab=rule"/,
  )
  assert.equal(list.click(`${ROLES}?screen=kinds&q=n&record=kinds.kind:b&tab=rule`, { row: 'b' }), false)
  // A parameter that names the page rather than the query makes a link another page.
  assert.equal(list.click(`${ROLES}?screen=other`), false)
})

test('collection islands: Back that closes a record lands on the query on screen and reads nothing', async (t) => {
  const list = rowListHarness(t, kindsProps, kindsAnswer, `${ROLES}?screen=kinds&q=n`)
  await settled()
  const reads = list.reads.length
  // The shell's record runtime opens a record over the list, and Back closes it.
  ;(globalThis as unknown as { history: History }).history.pushState(
    null,
    '',
    `${ROLES}?screen=kinds&q=n&record=kinds.kind:b`,
  )
  assert.equal(list.back(), true)
  assert.equal(list.reads.length, reads)
  // Forward onto the record is the shell's again.
  ;(globalThis as unknown as { history: History }).history.pushState(
    null,
    '',
    `${ROLES}?screen=kinds&q=n&record=kinds.kind:b`,
  )
  list.back(0)
  assert.equal(list.back(0), false)
})

test('collection islands: the bar follows the query each read applied', async (t) => {
  const list = rowListHarness(t, kindsProps, kindsAnswer, `${ROLES}?screen=kinds&q=Bì`)
  await settled()
  assert.match(
    list.html(),
    /data-kinds-list-controls="true">[\s\S]*?data-ui="search-filter"[\s\S]*?value="Bì"/,
  )
  list.click(`${ROLES}?screen=kinds&preset=managed`)
  await settled()
  assert.deepEqual(list.writes.at(-1), ['push', `${ROLES}?screen=kinds&preset=managed`])
  assert.doesNotMatch(list.html(), /value="Bì"/, 'the bar now holds the query the read applied')
})

test('collection islands: a clamped page never takes back an address the reader has moved on to', async (t) => {
  const list = rowListHarness(t, peopleProps, peopleAnswer, `${PEOPLE}?company=a`)
  await settled()
  for (const other of [`${PEOPLE}?company=b&q=An`, `${PEOPLE}?company=a&record=person%3A1`]) {
    let release = () => {}
    list.reply(
      (href) =>
        new Promise((resolve) => {
          release = () => resolve(Response.json({ ok: true, value: peopleAnswer(href) }))
        }),
    )
    history.pushState(null, '', `${PEOPLE}?company=a`)
    list.click(`${PEOPLE}?company=a&page=9`)
    await settled()
    history.pushState(null, '', other)
    document.dispatchEvent(new CustomEvent('ket:popstate', { cancelable: true }))
    release()
    await settled()
    assert.equal(`${location.pathname}${location.search}`, other)
  }
})

// The props of the screens themselves: none of them names the company as a parameter of its own.
const ORDERS = '/admin/purchase/orders'
const PRICES = '/admin/purchase/vendor-pricelists'
const purchaseLists: Array<[string, (href: string) => RowListProps]> = [
  [
    ORDERS,
    (href) =>
      orderListProps(translate, 'orders', {
        href,
        read: `${ORDERS}/read?company=a`,
        page: `${ORDERS}/{id}?company=a`,
        bar,
      }),
  ],
  [
    PRICES,
    (href) =>
      vendorPriceListProps(translate, {
        href,
        read: `${PRICES}/read?company=a`,
        page: `${PRICES}/{id}?company=a`,
        bar,
        headerLinks: [],
      }),
  ],
]
for (const [path, props] of purchaseLists)
  test(`collection islands: ${path} leaves another scope of its address to the shell`, async (t) => {
    const list = rowListHarness(t, props, peopleAnswer, `${path}?company=a`)
    await settled()
    for (const other of ['company=b', 'company=a&branch=2', 'company=a&lang=en', 'company=a&company=b']) {
      let release = () => {}
      list.reply(
        (href) =>
          new Promise((resolve) => {
            release = () => resolve(Response.json({ ok: true, value: peopleAnswer(href) }))
          }),
      )
      history.pushState(null, '', `${path}?company=a`)
      assert.equal(list.click(`${path}?company=a&page=9`), true)
      await settled()
      history.pushState(null, '', `${path}?${other}`)
      const reads = list.reads.length
      assert.equal(list.back(0), false, `Back to ${other} is the shell's`)
      release()
      await settled()
      assert.equal(list.location(), `${path}?${other}`, 'the late page leaves the address alone')
      assert.equal(list.reads.length, reads, 'and nothing is read for the other scope here')
      assert.ok(!list.html().includes(encodeURIComponent(`?${other}`)), 'no row comes back to it')
      assert.equal(list.click(`${path}?${other}&page=2`), false, 'a link there is another page')
    }
  })

test('collection islands: Back shows the words of the rows it brings back, also when reading them again fails', async (t) => {
  const list = rowListHarness(t, kindsProps, kindsAnswer, `${ROLES}?screen=kinds&q=Bì`)
  await settled()
  list.click(`${ROLES}?screen=kinds&q=An`)
  await settled()
  assert.match(list.html(), /data-ui="search-filter"[\s\S]*?value="An"/)
  list.reply(async () => new Response('{}', { status: 500 }))
  list.back()
  assert.match(list.html(), /data-ui="search-filter"[\s\S]*?value="Bì"/, 'before the answer')
  await settled()
  assert.match(list.html(), /data-ui="search-filter"[\s\S]*?value="Bì"/, 'and after it failed')
})

test('collection summaries refresh with filtering and escape server text', async (t) => {
  const list = rowListHarness(
    t,
    peopleProps,
    (href) => {
      const answer = peopleAnswer(href)
      return { ...answer, summary: `Total ${answer.total} <safe>` }
    },
    PEOPLE,
  )
  await settled()
  assert.match(list.html(), /Total 3 &lt;safe&gt;/)
  list.click(PEOPLE + '?q=An')
  await settled()
  assert.match(list.html(), /Total 1 &lt;safe&gt;/)
  assert.doesNotMatch(list.html(), /Total 3/)
})
