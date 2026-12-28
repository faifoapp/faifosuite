// The Manufacturing lists between the click and their answer (screens/components/list-frame.ts): each
// page's own view with its title and headings, and nothing the server has not confirmed.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToString } from '@faifoapp/ketjs-view'
import { translator } from '@faifoapp/ketjs-view/i18n'
import type { ClientPageView } from '../packages/faifosuite/src/ui/client-page.ts'
import type { RowListProps } from '../packages/faifosuite/src/ui/client/row-list-island.tsx'
import { bomListProps } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/boms/props.ts'
import { bomsPageView } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/boms/shell.tsx'
import { listFrame } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/components/list-frame.ts'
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

type Data = ReturnType<ReturnType<typeof listFrame>['data']>

const lists: [string, typeof orderListProps, ClientPageView<Data>, { vi: string; en: string }][] = [
  ['orders', orderListProps, ordersPageView, { vi: 'Lệnh sản xuất', en: 'Production orders' }],
  ['boms', bomListProps, bomsPageView, { vi: 'Định mức nguyên liệu', en: 'Bills of materials' }],
  ['work', workListProps, workPageView, { vi: 'Công đoạn', en: 'Operations' }],
  ['workCenters', workCenterListProps, workCentersPageView, { vi: 'Khu sản xuất', en: 'Work centers' }],
  [
    'qualityTemplates',
    qualityTemplateListProps,
    qualityTemplatesPageView,
    { vi: 'Mẫu kiểm chất lượng', en: 'Quality templates' },
  ],
  [
    'variance',
    consumptionListProps,
    consumptionPageView,
    { vi: 'Tiêu hao so định mức', en: 'Use against BOM' },
  ],
]

for (const [name, props, view, titles] of lists)
  for (const lang of ['vi', 'en'] as const)
    test(`${name} frame: title and headings are there before the answer (${lang})`, () => {
      const frame = listFrame(`manufacturing_backend.${name}.title`, `${name}-filter`, props)
      const _ = translator(frame.words, lang, { fallback: 'vi' })
      const url = new URL('http://ket.local/admin/manufacturing?q=An')
      const first = frame.data(_, url)
      const extra = { key: 'extra', label: 'Extra', format: { kind: 'text' as const, field: 'extra' } }
      const last = { list: { ...first.list, columns: [...first.list.columns, extra] } as RowListProps }
      const data = frame.data(_, url, last)
      const markup = renderToString(view(_, { navigation: true }, data))
      const content = markup
        .split('data-ket-slot="backend.content">')[1]!
        .replace(/<dialog\b[\s\S]*?<\/dialog>/g, '')
      const shown = content.replace(/<[^>]*>/g, ' ')
      assert.match(content, /<h1[^>]*data-ui="list-page-title"/)
      assert.ok(shown.includes(titles[lang]), titles[lang])
      for (const { label } of data.list.columns) assert.ok(shown.includes(label), label)
      assert.doesNotMatch(shown, /\b(manufacturing_backend|backend)\./)
      assert.match(content, /data-ui="ft-placeholder"/)
      assert.match(content, /value="An"/)
      // Columns come from the last visit; rows, the way to create and the read address never do.
      assert.equal(data.list.columns.at(-1)?.key, 'extra')
      assert.equal(data.list.initial, undefined)
      assert.equal(data.list.read, '')
      assert.equal(data.createHref, null)
      assert.doesNotMatch(content, /manufacturing\/(new|boms\/new|work-centers\/new|quality-templates\/new)/)
    })
