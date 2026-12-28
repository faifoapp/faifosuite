import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToString } from '@faifoapp/ketjs-view'
import type { Translator } from '@faifoapp/ketjs'
import { messages } from '../packages/faifosuite/src/modules/hospitality_core/messages.ts'
import { nightAuditView } from '../packages/faifosuite/src/modules/hospitality_core/screens/night-audit/page.tsx'
import type {
  NightAuditDay,
  NightAuditWorkbench,
} from '../packages/faifosuite/src/modules/hospitality_core/screens/night-audit/data.ts'
import {
  hospitalityExecutionFields,
  hospitalityRecordBack,
} from '../packages/faifosuite/src/modules/hospitality_core/screens/scoped-href.ts'

const t = ((key: string, params: Record<string, unknown> = {}) => {
  const value = messages.en[key.replace('hospitality_core.', '')]
  return (typeof value === 'string' ? value : key).replace(/\{(\w+)\}/g, (_: string, name: string) =>
    String(params[name] ?? `{${name}}`),
  )
}) as Translator
const url = new URL(
  'https://hospitality.test/admin/hospitality/night-audit?company=one&branches=north&branches=south&lang=en&property=hotel&auditDate=2026-10-29&q=discard',
)
const data: NightAuditWorkbench = {
  businessDate: '2026-10-29',
  propertyVersion: 3,
  timezone: 'Asia/Ho_Chi_Minh',
  closing: false,
  runState: null,
  canClose: false,
  pending: 1,
  arrivals: [
    {
      id: 'reservation',
      code: 'RES-1',
      guest: 'Synthetic guest',
      guaranteeKind: 'card',
      guaranteeValid: true,
      version: 2,
      choice: null,
      editable: true,
    },
  ],
}
const localHref = (address: URL) => address.pathname + address.search
const renderPage = (day: Partial<NightAuditDay> = {}, current = url) =>
  renderToString(
    nightAuditView(
      t,
      {},
      {
        locale: 'en',
        href: localHref(current),
        status: current.searchParams.get('status'),
        properties: [{ id: 'hotel', name: 'Hotel' }],
        auditDate: '2026-10-29',
        today: '2026-10-30',
        selected: {
          preview: {
            inHouseCount: 0,
            roomNightCount: 0,
            heldCount: 0,
            serviceDue: 0,
            rentDue: 0,
            estimatedAmount: 0,
          },
          runs: [],
          day: {
            workbench: data,
            propertyId: 'hotel',
            auditDate: '2026-10-29',
            href: localHref(current),
            requestKey: 'one-key',
            canDecide: true,
            canClose: true,
            canRepairGuarantee: true,
            ...day,
          },
        },
      },
    ),
  )
const renderWorkbench = (
  canDecide: boolean,
  workbench = data,
  draft?: NightAuditDay['draft'],
  current = url,
) => renderPage({ canDecide, workbench, draft }, current)

test('Night audit native selection keeps property, date and repeated execution scope in one inline GET form', () => {
  const scopeFields = hospitalityExecutionFields(url)
  assert.deepEqual(scopeFields, { company: 'one', branches: ['north', 'south'], lang: 'en' })
  const html = renderPage()
  const forms = [...html.matchAll(/<form\b[^>]*method="get"[^>]*>[\s\S]*?<\/form>/g)]
    .map((x) => x[0])
    .filter((form) => form.includes('action="/admin/hospitality/night-audit"'))
  assert.equal(forms.length, 1)
  for (const form of forms) {
    assert.match(form, /name="company" value="one"/)
    assert.match(form, /name="branches" value="north"/)
    assert.match(form, /name="branches" value="south"/)
    assert.match(form, /name="lang" value="en"/)
    assert.doesNotMatch(form, /name="q"/)
    assert.match(form, /name="property"/)
    assert.match(form, /name="auditDate"/)
    assert.match(form, /data-layout="inline"/)
  }
  assert.match(html, /data-ui="surface"/)
})

test('Night audit undecided readonly arrivals never claim a no-show decision', () => {
  const html = renderWorkbench(false)
  assert.match(html, /Undecided/)
  assert.doesNotMatch(html, /No-show|name="choice"|operation" value="decide-arrival"/)
  const hold = renderWorkbench(false, { ...data, arrivals: [{ ...data.arrivals[0]!, choice: 'hold' }] })
  assert.match(hold, /Hold room overnight/)
})

test('Night audit decision controls retain native scope, revision and inline fields inside working surfaces', () => {
  const html = renderWorkbench(true)
  // The property and date, the arrivals, the handover and the close.
  assert.equal((html.match(/data-ui="surface"/g) ?? []).length, 4)
  assert.match(html, /name="expectedVersion" value="2"/)
  assert.match(html, /name="requestKey" value="one-key:reservation"/)
  assert.match(html, /name="choice"/)
  assert.match(html, /data-layout="inline"/)
  assert.match(html, /branches=north&amp;branches=south/)
  assert.doesNotMatch(renderWorkbench(true, { ...data, closing: true }), /name="choice"/)
})

test('Night audit handover warnings do not block an otherwise ready close or invent forbidden repair links', () => {
  const html = renderWorkbench(false, {
    ...data,
    canClose: true,
    pending: 0,
    noticeAttention: 2,
    stockUnknown: 3,
    arrivals: [],
  })
  assert.match(html, /Stay notices needing information: 2/)
  assert.match(html, /Goods requests needing an outcome check: 3/)
  assert.match(html, /step=preview/)
  assert.doesNotMatch(html, /href="[^"]*(?:stay-notices|product-fulfillments)/)
  const legacy = renderWorkbench(false, { ...data, arrivals: [] })
  assert.match(legacy, /counts are not available/)
  assert.doesNotMatch(legacy, /Stay notices needing information: 0/)
})

test('A guarantee that no longer holds opens its dialog on the reservation, for a reader who may record it', () => {
  const invalid = { ...data, arrivals: [{ ...data.arrivals[0]!, guaranteeValid: false }] }
  const repair = /href="([^"]*\/reservations\/[^"]*)"/
  const refused = new URL(url)
  refused.searchParams.set('status', 'invalid')
  const address = renderPage({ workbench: invalid }, refused).match(repair)?.[1]
  assert.ok(address)
  const link = new URL(address.replaceAll('&amp;', '&'), url)
  assert.equal(link.pathname, '/admin/hospitality/reservations/reservation')
  assert.equal(link.searchParams.get('dialog'), 'guarantee')
  assert.equal(link.searchParams.has('action'), false)
  assert.deepEqual(link.searchParams.getAll('branches'), ['north', 'south'])
  const back = new URL(hospitalityRecordBack(link.href, '/admin/hospitality/reservations'), url)
  assert.equal(back.pathname, '/admin/hospitality/night-audit')
  assert.equal(back.searchParams.get('property'), 'hotel')
  assert.equal(back.searchParams.get('auditDate'), '2026-10-29')
  assert.equal(back.searchParams.has('status'), false)
  assert.deepEqual(back.searchParams.getAll('branches'), ['north', 'south'])
  const denied = renderPage({ workbench: invalid, canRepairGuarantee: false })
  assert.match(denied, /Guarantee evidence needs review/)
  assert.doesNotMatch(denied, repair)
  assert.doesNotMatch(renderPage(), /Guarantee evidence needs review/)
})

test('Night audit refusal keeps only the admitted row draft and cleans command feedback from the next action', () => {
  const refusedUrl = new URL(url)
  for (const [key, value] of Object.entries({ status: 'invalid', arrival: 'reservation', choice: 'no_show' }))
    refusedUrl.searchParams.set(key, value)
  const html = renderWorkbench(true, data, { reservationId: 'reservation', choice: 'no_show' }, refusedUrl)
  assert.match(html, /value="no_show" selected/)
  assert.match(html, /data-initial-draft="true"/)
  assert.match(html, /aria-invalid="true"/)
  assert.match(html, /decision was not saved/)
  const action = html.match(/<form\b[^>]*method="post"[^>]*>/)?.[0]
  assert.ok(action)
  assert.doesNotMatch(action, /status=|arrival=|choice=/)
  const foreign = renderWorkbench(true, data, { reservationId: 'foreign', choice: 'no_show' })
  assert.doesNotMatch(foreign, /data-initial-draft="true"|value="no_show" selected|aria-invalid="true"/)
})

test('Closing asks first and posts the revision and key the page was read with', () => {
  const ready = { ...data, canClose: true, pending: 0, arrivals: [] }
  const asked = new URL(url)
  asked.searchParams.set('step', 'preview')
  const html = renderPage({ workbench: ready }, asked)
  assert.match(html, /id="hospitality-close-confirmation"/)
  assert.match(html, /name="operation" value="request-night-audit"/)
  assert.match(html, /name="expectedVersion" value="3"/)
  assert.match(html, /name="requestKey" value="one-key"/)
  // Neither an address nor a permission alone opens the question.
  for (const refused of [
    renderPage({ workbench: ready }),
    renderPage({ workbench: ready, canClose: false }, asked),
    renderPage({ workbench: data }, asked),
  ])
    assert.doesNotMatch(refused, /request-night-audit|hospitality-close-confirmation/)
})
