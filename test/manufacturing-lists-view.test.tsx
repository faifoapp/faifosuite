import { withoutGlobalSearchDialog } from './helpers/shell.ts'
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { parseListState, type Translator } from '@faifoapp/ketjs'
import { renderToString, type TemplateResult } from '@faifoapp/ketjs-view'
import type { RowListAnswer } from '../packages/faifosuite/src/modules/backend/row-list-read.ts'
import { listSearchFilterConfig } from '../packages/faifosuite/src/modules/backend/search-filter.ts'
import { productionListSearch } from '../packages/faifosuite/src/modules/manufacturing_backend/search.ts'
import { bomListProps } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/boms/props.ts'
import { bomsPageView } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/boms/shell.tsx'
import { consumptionListProps } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/consumption/props.ts'
import { consumptionPageView } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/consumption/shell.tsx'
import { orderListProps } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/orders/props.ts'
import { ordersPageView } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/orders/shell.tsx'
import { qualityTemplateListProps } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/quality-templates/props.ts'
import { qualityTemplatesPageView } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/quality-templates/shell.tsx'
import { workListProps } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/work/props.ts'
import { workPageView } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/work/shell.tsx'
import { workCenterListProps } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/work-centers/props.ts'
import { workCentersPageView } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/work-centers/shell.tsx'
import type { RowListProps } from '../packages/faifosuite/src/ui/client/row-list-island.tsx'

const translate = ((key: string) => key) as Translator
translate.locale = 'en'
translate.has = () => true
translate.resolves = translate.has

const SCOPE = '?lang=en'
const answer = (path: string, rows: RowListAnswer['rows']): RowListAnswer => ({
  query: { q: '', page: 1 },
  href: `${path}${SCOPE}`,
  total: rows.length,
  page: 1,
  pages: 1,
  pageSize: 25,
  rows,
  groups: null,
  counts: {},
  isEmpty: false,
  sort: {},
  sorted: null,
  previous: null,
  next: null,
  clear: `${path}${SCOPE}`,
  search: listSearchFilterConfig(translate, {
    name: 'filter',
    bodyId: 'list',
    spec: productionListSearch,
    state: parseListState(productionListSearch, new URL(`https://ket.test${path}${SCOPE}`)).state,
    favorites: [],
    functions: { apply: 'apply' },
  }),
})

const LISTS: Array<{
  name: string
  props: RowListProps
  opens: string
  view(list: RowListProps, createHref: string | null): TemplateResult
  creates: boolean
}> = [
  {
    name: 'orders',
    props: orderListProps(translate, answer('/admin/manufacturing', []), SCOPE),
    opens: '/admin/manufacturing/orders/{id}?lang=en',
    view: (list, createHref) => ordersPageView(translate, {}, { list, createHref }),
    creates: true,
  },
  {
    name: 'boms',
    props: bomListProps(translate, answer('/admin/manufacturing/boms', []), SCOPE),
    opens: '/admin/manufacturing/boms/{id}?lang=en',
    view: (list, createHref) => bomsPageView(translate, {}, { list, createHref }),
    creates: true,
  },
  {
    name: 'work',
    props: workListProps(translate, answer('/admin/manufacturing/work', []), SCOPE),
    opens: '/admin/manufacturing/work/{id}?lang=en',
    view: (list) => workPageView(translate, {}, { list }),
    creates: false,
  },
  {
    name: 'work centers',
    props: workCenterListProps(translate, answer('/admin/manufacturing/work-centers', []), SCOPE),
    opens: '/admin/manufacturing/work-centers/{id}?lang=en',
    view: (list, createHref) => workCentersPageView(translate, {}, { list, createHref }),
    creates: true,
  },
  {
    name: 'quality templates',
    props: qualityTemplateListProps(translate, answer('/admin/manufacturing/quality-templates', []), SCOPE),
    opens: '/admin/manufacturing/quality-templates/{id}?lang=en',
    view: (list, createHref) => qualityTemplatesPageView(translate, {}, { list, createHref }),
    creates: true,
  },
  {
    name: 'consumption',
    props: consumptionListProps(translate, answer('/admin/manufacturing/consumption', []), SCOPE),
    opens: '/admin/manufacturing/orders/{id}?lang=en',
    view: (list) => consumptionPageView(translate, {}, { list }),
    creates: false,
  },
]

test('manufacturing lists: each page is its frame, three islands and a guide, and no form', () => {
  for (const { name, props, view } of LISTS) {
    const html = renderToString(view(props, '/create'))
    assert.equal(html.match(/data-ui="list-page"/g)?.length, 1, name)
    for (const island of ['row-list-controls', 'row-list', 'row-list-footer'])
      assert.match(html, new RegExp(`data-island="backend\\.${island}"`), `${name}: ${island}`)
    assert.match(html, /id="manufacturing-[a-z-]+-help"/, `${name}: help`)
    assert.doesNotMatch(withoutGlobalSearchDialog(html), /data-ui="record-form"|data-ui="modal-layer"/, name)
  }
})

test('manufacturing lists: a row opens its page, and Create needs the grant', () => {
  for (const { name, props, opens, view, creates } of LISTS) {
    assert.equal(props.open.kind, 'page', name)
    if (props.open.kind === 'page') assert.equal(props.open.path, opens, name)
    // The link carries the list it was pressed on, for Cancel to return to.
    assert.equal(/href="\/create\?returnTo=/.test(renderToString(view(props, '/create'))), creates, name)
    assert.doesNotMatch(renderToString(view(props, null)), /href="\/create/, name)
  }
})

test('consumption report: a row opens the order of its component', () => {
  const { props } = LISTS.find((list) => list.name === 'consumption')!
  assert.deepEqual(props.open.kind === 'page' && props.open.idField, 'productionId')
})

test('consumption report: the reader chooses its columns', () => {
  const { props } = LISTS.find((list) => list.name === 'consumption')!
  assert.equal(props.chooseColumns, true)
  assert.ok(props.labels.columns)
})

test('work centers: a reader without the grant sees the locked page', () => {
  const html = renderToString(workCentersPageView(translate, {}, { list: null }))
  assert.match(html, /data-visual="locked"/)
  assert.match(html, /manufacturing_backend\.workCenters\.lockedHint/)
  assert.doesNotMatch(html, /data-island="backend\.row-list"/)
})
