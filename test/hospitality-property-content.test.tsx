import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Route, ServeContext, Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { messages } from '../packages/faifosuite/src/modules/hospitality_core/messages.ts'
import { hospitalityRequestContent } from '../packages/faifosuite/src/modules/hospitality_core/screens/content-request.tsx'
import { preparePropertyContent } from '../packages/faifosuite/src/modules/hospitality_core/screens/property-content/prepare.ts'
import type { PropertyContentData } from '../packages/faifosuite/src/modules/hospitality_core/screens/property-content/types.ts'
import { contentRedirect } from '../packages/faifosuite/src/modules/hospitality_core/screens/request/content.tsx'
import type { PropertyDetail } from '../packages/faifosuite/src/modules/hospitality_core/screens/shared/property.tsx'
import { propertyContentView } from '../packages/faifosuite/src/modules/hospitality_core/screens/property-content/view.tsx'
import type { PropertyWorkbench } from '../packages/faifosuite/src/modules/hospitality_core/screens/property/data.ts'

const translate = ((key: string) => messages.en[key.replace('hospitality_core.', '')] ?? key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = () => true

const property = { id: 'hotel', name: 'Synthetic property', version: 7 } as PropertyDetail
const workbench: PropertyWorkbench = {
  buildings: [],
  floors: [],
  charges: [],
  locales: [
    { id: 'hotel-vi', locale: 'vi', title: 'Khách sạn', description: 'Mô tả', version: 2 },
    { id: 'hotel-en', locale: 'en', title: 'Hotel', description: 'About', version: 3 },
    { id: 'king-en', roomTypeId: 'king', locale: 'en', title: 'King room', description: 'Bed', version: 4 },
  ],
  roomTypes: [{ id: 'king', name: 'King', imageCount: 2 }],
  imageCount: 2,
  primaryImage: true,
  missingContent: [],
  photoTarget: null,
  images: [
    { id: 'front', attachmentId: 'file/one', category: 'exterior', caption: 'Front', primary: true },
    { id: 'lobby', attachmentId: 'file-two', category: 'lobby', caption: null, primary: false },
  ],
}
const everything = Object.fromEntries(
  [
    'saveContentLocale',
    'removeContentLocale',
    'listContentImages',
    'attachContentImage',
    'updateContentImage',
    'setPrimaryContentImage',
    'reorderContentImages',
    'removeContentImage',
  ].map((name) => [name, true]),
)
const prepare = (
  query = '',
  options: Partial<Parameters<typeof preparePropertyContent>[0]> = {},
): PropertyContentData =>
  preparePropertyContent({
    property,
    data: workbench,
    url: new URL(`http://hotel.test/admin/hospitality/properties/hotel?company=one&section=content${query}`),
    can: everything,
    ...options,
  })
const draw = (data: PropertyContentData) =>
  renderToString(propertyContentView(translate, data)).replace(/<!--[\s\S]*?-->/g, '')

test('the Content tab is plain data and draws the same after a JSON round trip', () => {
  for (const query of [
    '',
    '&photos=king',
    '&dialog=image-upload',
    '&dialog=image-edit&image=lobby',
    '&dialog=image-remove&image=lobby',
    '&dialog=locale-remove&item=hotel-en',
  ]) {
    const data = prepare(query)
    assert.equal(draw(JSON.parse(JSON.stringify(data))), draw(data), query)
  }
})

test('each image command carries the property version, its own key and the order it asks for', () => {
  const { images } = prepare().gallery
  assert.equal(images[0]!.src, '/files/file%2Fone')
  assert.equal(images[0]!.makePrimary, undefined)
  assert.equal(images[0]!.moveUp, undefined)
  assert.equal(images[1]!.moveDown, undefined)
  assert.deepEqual(JSON.parse(images[0]!.moveDown!.fields.ids!), ['lobby', 'front'])
  const commands = [images[0]!.moveDown!, images[1]!.moveUp!, images[1]!.makePrimary!]
  assert.deepEqual(new Set(commands.map(({ fields }) => fields.expectedPropertyVersion)), new Set(['7']))
  assert.equal(new Set(commands.map(({ fields }) => fields.requestKey)).size, 3)
})

test('a viewer without a right gets neither its command nor its dialog', () => {
  const none = prepare('&dialog=image-upload', { can: {} })
  assert.equal(none.dialog, null)
  assert.equal(none.newLocaleHref, undefined)
  assert.equal(none.gallery.uploadHref, undefined)
  assert.doesNotMatch(draw(none), /<form\b|dialog=|record=hospitality\.locale/)
  assert.ok(draw(none).includes(String(messages.en['gallery.denied'])))
  for (const query of ['&dialog=image-edit&image=lobby', '&dialog=locale-remove&item=hotel-en'])
    assert.equal(prepare(query, { can: { listContentImages: true } }).dialog, null, query)
})

test('a room type shows its own text and images, and its commands name it', () => {
  const data = prepare('&photos=king', { data: { ...workbench, photoTarget: 'king' } })
  assert.deepEqual(
    data.locales.map((row) => row.id),
    ['king-en'],
  )
  assert.ok(data.defaultLocaleHref, 'the room type still misses its Vietnamese text')
  assert.equal(data.gallery.name, 'King')
  assert.equal(data.gallery.required, 3)
  assert.equal(data.gallery.images[1]!.makePrimary!.fields.roomTypeId, 'king')
  const upload = prepare('&photos=king&dialog=image-upload', {
    data: { ...workbench, photoTarget: 'king' },
  }).dialog
  assert.equal(
    new URL(upload!.command.action, 'http://hotel.test').searchParams.get('target'),
    'room_type:king',
  )
})

test('the Vietnamese text and an image of another target cannot be removed from the address', () => {
  assert.equal(prepare().locales.find((row) => row.locale === 'vi')!.removeHref, undefined)
  assert.equal(prepare('&dialog=locale-remove&item=king-en').dialog, null)
  assert.equal(prepare('&dialog=image-remove&image=elsewhere').dialog, null)
})

test('a refused upload keeps what was typed, its reason and its request key', () => {
  const data = prepare('&dialog=image-upload', {
    errors: ['The file is too small'],
    draft: { category: 'lobby', caption: 'Evening lobby', requestKey: 'same-command' },
  })
  assert.equal(data.dialog!.command.fields.requestKey, 'same-command')
  const html = draw(data)
  for (const text of ['The file is too small', 'Evening lobby', 'data-initial-draft="true"'])
    assert.ok(html.includes(text), text)
})

test('an upload opened from a room type keeps the company, the branch and the way back', async () => {
  const back = '/admin/hospitality/room-types/king?company=one&branch=west'
  const { command } = prepare(
    `&branch=west&lang=en&photos=king&dialog=image-upload&returnTo=${encodeURIComponent(back)}`,
    { data: { ...workbench, photoTarget: 'king' } },
  ).dialog!
  const upload = new URL(command.action, 'http://hotel.test')
  const kept = { company: 'one', branch: 'west', lang: 'en', returnTo: back }
  const keeps = (url: URL) => {
    for (const [key, value] of Object.entries(kept))
      assert.deepEqual(url.searchParams.getAll(key), [value], key)
  }
  keeps(upload)

  // What the upload answers with, then the address that one leads to.
  const selection = {
    properties: [],
    roomTypes: [],
    propertyId: 'hotel',
    roomTypeId: 'king',
    target: 'room_type:king',
  }
  const saved = new URL(contentRedirect(upload, selection, 'saved').headers!.location!, upload)
  assert.equal(saved.searchParams.get('target'), 'room_type:king')
  keeps(saved)
  const ctx = {
    call: async (name: string) =>
      name === 'hospitality_core.listProperties' ? [{ id: 'hotel' }] : [{ id: 'king' }],
  } as unknown as ServeContext
  const route = (hospitalityRequestContent as (ctx: ServeContext) => Route)(ctx)
  const answer = await route(saved, { method: 'GET', headers: {} } as Parameters<Route>[1], {})
  const page = new URL(answer.headers!.location!, saved)
  assert.equal(page.pathname, '/admin/hospitality/properties/hotel')
  assert.equal(page.searchParams.get('photos'), 'king')
  assert.equal(page.searchParams.get('status'), 'saved')
  keeps(page)
})
