import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { createLinks } from '../packages/faifosuite/src/modules/hospitality_core/screens/create/answer.ts'
import { createPageView } from '../packages/faifosuite/src/modules/hospitality_core/screens/create/page.tsx'
import type {
  LocationKind,
  LocationPage,
} from '../packages/faifosuite/src/modules/hospitality_core/screens/location/data.ts'
import {
  locationForm,
  locationFormData,
} from '../packages/faifosuite/src/modules/hospitality_core/screens/location/form.ts'
import { hospitalityHelpSource } from '../packages/faifosuite/src/modules/hospitality_core/screens/screen-help.tsx'
import { locationPageView } from '../packages/faifosuite/src/modules/hospitality_core/screens/location/page.tsx'
import { formRefusal } from '../packages/faifosuite/src/modules/backend/forms.ts'

const t = ((key: string) => key) as Translator
t.locale = 'en'

const draw = (
  kind: LocationKind,
  {
    query = '',
    editable = true,
    held = {},
  }: { query?: string; editable?: boolean; held?: Partial<LocationPage> } = {},
) => {
  const path = kind === 'building' ? 'buildings' : 'levels'
  const address = `/admin/hospitality/${path}/one?company=c1&branch=b1&lang=en${query}`
  const floors = [
    {
      id: 'floor',
      propertyId: 'hotel',
      buildingId: 'one',
      code: 'F1',
      name: 'Floor 1',
      sequence: 10,
      active: true,
    },
  ]
  const page: LocationPage = {
    kind,
    address,
    locale: 'en',
    id: 'one',
    code: 'A',
    name: 'Synthetic location',
    active: true,
    version: 3,
    property: { id: 'hotel', name: 'Synthetic hotel', version: 9 },
    ...(kind === 'floor' ? { building: 'Synthetic building' } : {}),
    activeFloors: kind === 'building' ? 1 : 0,
    activeRooms: 0,
    contents: kind === 'building' ? { floors } : { rooms: [] },
    form: locationFormData(
      t,
      kind,
      {
        id: 'one',
        propertyId: 'hotel',
        ...(kind === 'floor' ? { buildingId: 'building' } : {}),
        code: 'A',
        name: 'Synthetic location',
        sequence: 10,
        expectedVersion: 3,
        expectedPropertyVersion: 9,
        requestKey: 'structure-render-key',
      },
      new URL(address, 'https://suite.test'),
      'en',
      editable,
    ),
    errors: [],
    lifecycleKey: 'lifecycle-key',
    ...held,
  }
  return renderToString(locationPageView(t, { locale: 'en' }, page))
}

for (const kind of ['building', 'floor'] as const) {
  test(`a ${kind} page has one title, its draft and links that keep the company and branch`, () => {
    const html = draw(kind)
    assert.equal((html.match(/<h1\b/g) ?? []).length, 1)
    assert.match(html, /data-ui="record-page"/)
    assert.match(html, /name="expectedVersion" value="3"/)
    assert.match(html, /name="expectedPropertyVersion" value="9"/)
    assert.match(html, /name="requestKey" value="structure-render-key"/)
    assert.match(html, /data-unsaved-prompt="hospitality_core.form.discardDraft"/)
    assert.match(html, /data-initial-draft="true"/)
    assert.match(html, /href="[^"]*section=structure[^"]*company=c1[^"]*branch=b1/)
    assert.doesNotMatch(html, /data-ui="confirm-dialog-message"/)
  })

  test(`a ${kind} that is still in use cannot be archived`, () => {
    const inUse = draw(kind, { query: '&confirm=archive', held: { activeRooms: 1 } })
    assert.match(inUse, /data-ui="confirm-dialog-message"/)
    assert.match(inUse, /name="requestKey" value="lifecycle-key"/)
    const submit = new RegExp(`<button\\b[^>]*form="${kind}-lifecycle-form"[^>]*>`)
    assert.match(inUse.match(submit)![0], /disabled/)
    const empty = draw(kind, { query: '&confirm=archive', held: { activeFloors: 0, activeRooms: 0 } })
    assert.doesNotMatch(empty.match(submit)![0], /disabled/)
  })

  test(`a ${kind} read without the right to change it has nothing to submit`, () => {
    const html = draw(kind, { query: '&confirm=archive', editable: false, held: { lifecycleKey: undefined } })
    // The shell's own search submits too; only a form that posts is the page's.
    const posts = (html.match(/<form\b[^>]*>[\s\S]*?<\/form>/g) ?? []).filter((form) =>
      /method="post"/.test(form),
    )
    assert.doesNotMatch(posts.join(''), /type="submit"/)
    assert.doesNotMatch(html, /href="[^"]*confirm=archive|data-unsaved-prompt|confirm-dialog-message/)
    assert.match(html, /disabled/)
  })
}

test('a refused archive links back to the location, not to the command address', () => {
  const html = draw('building', {
    held: { address: '/admin/hospitality/buildings/one/archive?lang=en', errors: ['Still in use'] },
  })
  assert.match(html, /Still in use/)
  assert.doesNotMatch(html, /href="[^"]*\/archive/)
})

test('a location name and order are checked before they are saved', () => {
  const check = (name: string, sequence: string) => formRefusal(t).check(locationForm, { name, sequence })
  assert.deepEqual(check(' East wing ', '20'), { name: 'East wing', sequence: 20 })
  assert.deepEqual(check('East wing', ''), { name: 'East wing' })
  assert.equal(check('  ', '20'), null)
  assert.equal(check('East wing', '1.5'), null)
})

test('a create page shows the refusal above the form it kept', () => {
  const { action, back } = createLinks(
    new URL('https://suite.test/admin/hospitality/rooms/new?company=c1&q=10&property=hotel'),
    'en',
    '/admin/hospitality/rooms',
    'hotel',
  )
  const html = renderToString(
    createPageView(
      t,
      { locale: 'en' },
      {
        title: 'New room',
        section: { title: 'New room', hint: 'Hint' },
        refused: { title: 'Not saved', message: 'Code taken' },
        form: {
          action,
          hidden: { requestKey: 'kept' },
          submit: 'Create',
          editable: true,
          draft: true,
          discard: 'Leave?',
          cancel: { href: back, label: 'Cancel' },
          fields: [{ name: 'code', label: 'Code', value: '101' }],
        },
      },
    ),
  )
  assert.ok(html.indexOf('Code taken') < html.indexOf('method="post"'))
  assert.match(html, /name="requestKey"[^>]*value="kept"/)
  const returnTo = new URL(
    new URL(action, 'https://suite.test').searchParams.get('returnTo')!,
    'https://suite.test',
  )
  assert.equal(returnTo.pathname, '/admin/hospitality/rooms')
  for (const [name, value] of [
    ['company', 'c1'],
    ['q', '10'],
    ['property', 'hotel'],
  ] as const)
    assert.deepEqual(returnTo.searchParams.getAll(name), [value])
})

test('every page of the hotel setup has its Help in both languages', () => {
  const pages = [
    ...['inventory', 'properties', 'properties/new', 'properties/one', 'buildings/one', 'levels/one'],
    ...['rooms', 'rooms/new', 'rooms/one', 'room-types', 'room-types/new', 'room-types/one'],
    ...['amenities', 'policies', 'rate-plans'],
  ]
  for (const page of pages) {
    const help = (locale: string) =>
      hospitalityHelpSource(new URL(`/admin/hospitality/${page}`, 'http://hotel.test'), locale)
    assert.match(help('vi') ?? '', /Cách sử dụng màn hình/, page)
    assert.match(help('en') ?? '', /How to use this screen/, page)
  }
})
