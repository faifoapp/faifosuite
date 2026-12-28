// A company or branch may be named more than once in the address. Every Manufacturing link and list read
// must carry all of them, or the reader lands in another scope.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToString } from '@faifoapp/ketjs-view'
import { translator } from '@faifoapp/ketjs-view/i18n'
import {
  keepReturn,
  productionScope,
  recordBackHref,
} from '../packages/faifosuite/src/modules/manufacturing_backend/navigation.ts'
import { listWords } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/components/list-words.ts'
import { orderScreen } from '../packages/faifosuite/src/modules/manufacturing_backend/screens/order/shell.tsx'
import {
  type WorkOrderPageOptions,
  workOrderScreen,
} from '../packages/faifosuite/src/modules/manufacturing_backend/screens/work/record.tsx'

const scope = 'lang=vi&company=one&companies=one&companies=two&branch=x&branches=x&branches=y'
const _ = translator(listWords, 'vi', { fallback: 'vi' })

test('Manufacturing links keep every company and branch of the address', () => {
  const url = new URL(`http://ket.local/admin/manufacturing/work/a?${scope}&q=x`)
  assert.equal(productionScope(url), `?${scope}`)
  assert.equal(recordBackHref(url, '/admin/manufacturing/work'), `/admin/manufacturing/work?${scope}`)
  assert.equal(productionScope(new URL('http://ket.local/admin/manufacturing')), '')
})

test('A record keeps the way back it was opened with, and only one inside the admin', () => {
  const at = (query: string) => new URL(`http://ket.local/admin/manufacturing/work/a?${query}`)
  const back = '/admin/manufacturing/work?lang=vi&q=May'
  assert.equal(
    keepReturn(at(new URLSearchParams({ returnTo: back }).toString()), '/admin/manufacturing/work/a?lang=vi'),
    `/admin/manufacturing/work/a?lang=vi&${new URLSearchParams({ returnTo: back })}`,
  )
  for (const query of ['', 'returnTo=https%3A%2F%2Fevil.example%2Fadmin%2F'])
    assert.equal(keepReturn(at(query), '/admin/manufacturing/work/a'), '/admin/manufacturing/work/a')
})

test('An operation opened from its order stays in the scope of the order', () => {
  const html = renderToString(
    orderScreen(
      _,
      {},
      {
        id: 'mo',
        name: 'MO',
        state: 'in_progress',
        productQty: '1',
        workOrders: [{ id: 'cut', name: 'Cắt', state: 'ready', version: 1 }],
      },
      [],
      `/admin/manufacturing/orders/mo?${scope}`,
    ),
  )
  assert.ok(html.includes(`href="/admin/manufacturing/work/cut?${scope.replaceAll('&', '&amp;')}"`), html)
})

test('Output refused on an operation is shown again with its quantity, lot and weight', () => {
  const options: WorkOrderPageOptions = {
    row: {
      id: 'pack',
      name: 'Đóng hộp',
      state: 'in_progress',
      last: true,
      productionState: 'in_progress',
      version: 2,
      productionVersion: 7,
    },
    action: '/admin/manufacturing/work/pack',
    backHref: '/',
    orderHref: '/',
    errors: [],
    may: { work: true, assign: false, take: false, output: true },
    unit: 'hộp',
    weigh: { unitWeight: '0.5', tolerance: '2' },
    values: { quantity: '21', lotName: 'LO-21', weight: '10.5' },
  }
  const html = renderToString(workOrderScreen(_, {}, options))
  for (const [name, value] of Object.entries({ ...options.values, productionVersion: '7' }))
    assert.match(html, new RegExp(`name="${name}"[^>]*value="${value}"`), name)
})
