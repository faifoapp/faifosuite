import { roomsScreen } from '../packages/faifosuite/src/modules/hospitality_core/screens/rooms.tsx'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { Translator } from '@faifoapp/ketjs'
import { renderToString } from '@faifoapp/ketjs-view'
import { collectionSearchFrame } from '../packages/faifosuite/src/modules/backend/collection-search.ts'
import { RecordForm } from '../packages/faifosuite/src/ui/index.ts'
import { ListScreenFrame as LoyaltyFrame } from '../packages/faifosuite/src/modules/loyalty_backend/screens/page-frame.tsx'
import { ListScreenFrame as SharedFrame } from '../packages/faifosuite/src/ui/list-screen.tsx'
import { billingScreen } from '../packages/faifosuite/src/modules/hospitality_billing/screens/billing.tsx'

const translate = ((key: string) => key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = () => true

test('domain filters compose with compact search and paging in every experience frame', () => {
  for (const Frame of [LoyaltyFrame, SharedFrame]) {
    const html = renderToString(
      Frame({
        translator: translate,
        title: 'Collection',
        frame: {
          chrome: {
            search: { name: 'q', value: 'Suite', placeholder: 'Find', keep: { lang: 'vi' } },
            pager: { from: 1, to: 30, total: 31, next: '/list?lang=vi&page=2' },
          },
        },
        controls: (
          <RecordForm
            action="/domain-filter"
            method="get"
            fields={[
              {
                name: 'property',
                label: 'Property',
                type: 'select',
                value: 'hotel',
                options: [{ value: 'hotel', label: 'Hotel' }],
              },
            ]}
            hidden={{ lang: 'vi' }}
            submit="Apply"
            submitVariant="secondary"
          />
        ),
        body: <p>Collection body</p>,
      }),
    )
    assert.match(html, /data-ui="list-chrome"[^>]*data-layout="command"/)
    assert.match(html, /name="q"[^>]*value="Suite"/)
    assert.match(html, /<details\b[\s\S]*action="\/domain-filter"[\s\S]*<\/details>/)
    assert.match(html, /name="property"[\s\S]*value="hotel"[^>]*selected/)
    assert.equal((html.match(/data-ui="pager-range"/g) ?? []).length, 1)
    assert.ok(html.indexOf('data-ui="pager-range"') < html.indexOf('Collection body'))
  }
})

test('billing pagination preserves the collection-wide eligible invoice action', () => {
  const rows = Array.from({ length: 31 }, (_, index) => ({
    folioId: `folio-${index}`,
    version: 0,
    folioCode: `FOL-${index}`,
    guest: null,
    closedAt: null,
    folioState: 'closed',
    folioTotal: '100.25',
    chargeCount: 1,
    missingRules: [],
    blockers:
      index === 30
        ? []
        : [{ code: 'journal_missing' as const, repairHref: '/admin/accounting/journals/new' }],
    moveId: null,
    moveName: null,
    amountTotal: null,
    amountDue: null,
    paymentState: null,
  }))
  const frame = collectionSearchFrame(
    new URL('https://example.test/admin/hospitality/billing?page=1'),
    {},
    'Billing',
  )
  const html = renderToString(billingScreen(translate, rows, frame))
  assert.match(html, /1-30 \/ 31/)
  assert.doesNotMatch(html, /data-row="folio-30"/)
  assert.match(html, /hospitality_billing\.action\.invoiceAll/)
})

test('room filters preserve repeated query values, search and column state while resetting the page', () => {
  const frame = collectionSearchFrame(
    new URL(
      'https://example.test/admin/hospitality/rooms?lang=vi&property=hotel&q=Room&page=2&tag=one&tag=two&columns=code,name,status',
    ),
    {},
    'Rooms',
  )
  const rows = Array.from({ length: 35 }, (_, index) => ({
    id: `room-${index + 1}`,
    propertyId: 'hotel',
    roomTypeId: 'suite',
    code: `R-${index + 1}`,
    name: `Room ${index + 1}`,
    capacity: 2,
    status: 'available',
    active: true,
  }))
  const html = renderToString(
    roomsScreen(
      translate,
      { rows, properties: [], propertyId: 'hotel', roomTypes: [], buildings: [], floors: [] },
      'vi',
      frame,
    ),
  )
  assert.match(html, /31-35 \/ 35/)
  assert.match(html, /data-row="room-31"/)
  assert.doesNotMatch(html, /data-row="room-30"/)
  const form = html.match(/<form\b[^>]*action="\/admin\/hospitality\/rooms"[^>]*>[\s\S]*?<\/form>/)?.[0] ?? ''
  assert.match(form, /name="q"[^>]*value="Room"/)
  assert.match(form, /name="lang"[^>]*value="vi"/)
  assert.match(form, /name="columns"[^>]*value="code,name,status"/)
  assert.match(form, /name="tag"[^>]*value="one"/)
  assert.match(form, /name="tag"[^>]*value="two"/)
  assert.doesNotMatch(form, /name="page"/)
  assert.equal((form.match(/name="property"/g) ?? []).length, 1)
})
