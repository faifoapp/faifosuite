import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createSalesRead } from '../packages/faifosuite/src/modules/crm_backend/sales/read.mjs'
import { adminSalesRoutes } from '../packages/faifosuite/src/modules/crm_backend/sales/routes.mjs'
import {
  salesDataQuery,
  salesModelQuery,
} from '../packages/faifosuite/src/modules/crm_backend/sales/address.mjs'
import { drawSales } from './helpers/crm-sales-view.ts'

// Cosmetic's public CRM presenter, with synthetic configuration and no database or production calls.
const reader = createSalesRead({
  clock: '2026-10-14T09:00:00+07:00',
  people: [],
  access: { canRead: () => true, canWrite: () => false },
})
const state = {
  revision: 1,
  records: [],
  activities: [],
  plans: [],
  config: { teams: [], assignmentRules: [], stages: [], lostReasons: [], tags: [], scoreRules: [] },
}
const query = (tab: string, lang: string) => new URLSearchParams({ screen: 'crm-settings', tab, lang })
const modelFor = (tab: string, lang: string, role: string) =>
  reader.readSalesScreen(state, query(tab, lang), { id: 'reader', role })
const render = (model: ReturnType<typeof modelFor>, tab: string, lang: string) =>
  drawSales(model, query(tab, lang).toString(), lang as 'vi' | 'en')
const activeTab = (html: string) =>
  [...html.matchAll(/<a\b[^>]*>/g)]
    .filter(([tag]) => tag.includes('aria-current="page"'))
    .map(([tag]) => /id="crm-settings-tabs-([^"]+)-tab"/.exec(tag)?.[1])
    .filter(Boolean)

for (const lang of ['vi', 'en'])
  for (const role of ['manager', 'agent']) {
    test(`CRM configuration follows the current address with one cached read (${lang}, ${role})`, () => {
      for (const initial of ['people', 'process', 'scoring']) {
        const model = modelFor(initial, lang, role)
        const before = JSON.stringify(model)
        // Clicks and history entries reuse the read. Starting on a deep link must not pin its tab either.
        for (const tab of ['process', 'scoring', 'people', 'scoring', 'process']) {
          const html = render(model, tab, lang)
          assert.deepEqual(activeTab(html), [tab], `initial=${initial}, address=${tab}`)
          const markers =
            lang === 'vi'
              ? { people: 'Đội bán hàng', process: 'Giai đoạn bán hàng', scoring: 'Quy tắc chấm điểm' }
              : { people: 'Sales teams', process: 'Sales stages', scoring: 'Scoring rules' }
          for (const [name, title] of Object.entries(markers)) {
            assert.equal(html.includes(title), name === tab, `${name} content at ${tab}`)
          }
          assert.equal(html.includes('dialog=config'), role === 'manager')
        }
        assert.equal(JSON.stringify(model), before, 'view navigation must not mutate the read')
      }
    })
  }

test('CRM configuration deep links and invalid/missing tabs use the same default', () => {
  const model = modelFor('process', 'en', 'manager')
  for (const tab of ['', 'unknown', 'PROCESS'])
    assert.deepEqual(activeTab(render(model, tab, 'en')), ['people'])
  for (const tab of ['people', 'process', 'scoring']) {
    const url = new URL(`/admin/crm/configuration?tab=${tab}&lang=en`, 'http://ket.local')
    const address = adminSalesRoutes.parse(url)!
    assert.equal(adminSalesRoutes.href(address.toString()), url.pathname + url.search)
    assert.deepEqual(activeTab(render(modelFor(tab, 'en', 'manager'), tab, 'en')), [tab])
  }
})

test('CRM view-only navigation preserves the read identity and does not enter configuration data', () => {
  const base = 'screen=crm-settings&lang=en'
  const before = modelFor('people', 'en', 'manager')
  for (const extra of ['tab=people', 'tab=process', 'tab=scoring', 'peek=record-1', 'bucket=upcoming']) {
    const address = `${base}&${extra}`
    assert.equal(salesDataQuery(address), salesDataQuery(base))
    assert.deepEqual(
      reader.readSalesScreen(state, new URLSearchParams(address), { id: 'reader', role: 'manager' }),
      before,
    )
  }
  assert.ok('settings' in before && before.settings)
  assert.equal(
    Object.hasOwn(before.settings, 'tab'),
    false,
    'the API must not become a second view-state owner',
  )
  for (const extra of [
    'lang=vi',
    'dialog=config&group=stages',
    'error=refusal',
    'team=another',
    'q=search',
  ]) {
    assert.notEqual(salesDataQuery(`${base}&${extra}`), salesDataQuery(base), extra)
  }
})

test('CRM dialogs drawn from the page already read keep its read; one about another record asks for it', () => {
  const same = [
    ['screen=lead-detail&id=OP-1', 'dialog=close'],
    ['screen=lead-detail&id=OP-1', 'dialog=quote-edit&quote=Q-1'],
    ['screen=crm-settings', 'dialog=config&group=stages'],
    ['screen=pipeline&team=a', 'peek=OP-1'],
    ['screen=activity-planner', 'q=mẫu&bucket=all'],
  ]
  for (const [page, extra] of same) assert.equal(salesModelQuery(`${page}&${extra}`), salesModelQuery(page!))
  const other = [
    ['screen=pipeline', 'dialog=move&id=OP-1'],
    ['screen=activity-planner', 'dialog=activity-complete&id=OP-1&activity=a'],
    ['screen=pipeline', 'q=mẫu'],
    ['screen=lead-detail&id=OP-1', 'lang=en'],
  ]
  for (const [page, extra] of other)
    assert.notEqual(salesModelQuery(`${page}&${extra}`), salesModelQuery(page!), extra)
})
