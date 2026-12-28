import assert from 'node:assert/strict'
import { filterHref } from '../packages/faifosuite/src/ui/link-filters.tsx'
import { test } from 'node:test'
import {
  saleRecordBack,
  saleScopeQuery,
} from '../packages/faifosuite/src/modules/sale_backend/record/routes.ts'
import { orderPageHref } from '../packages/faifosuite/src/modules/sale_backend/screens/order/href.ts'
import {
  actionHref,
  orderHref,
  proofHref,
} from '../packages/faifosuite/src/modules/sale_backend/screens/collections/links.ts'
import { linksOf } from '../packages/faifosuite/src/modules/sale_backend/screens/collections/workspace/read.ts'
import {
  copyScope,
  inScope,
  sameScope,
  scopeFields,
  singleScopeFields,
} from '../packages/faifosuite/src/ui/scope.ts'

const scope = 'lang=vi&company=a&companies=a&companies=b&branch=x&branches=x&branches=y'
const page = new URL(`http://ket.local/admin/sales/orders?${scope}&q=ao`)

test('Sales list reads and record links keep every scope value', () => {
  assert.equal(saleScopeQuery(page), `?${scope}`)
  assert.equal(saleScopeQuery(new URL('http://ket.local/admin/sales/orders?q=ao')), '')
  const record = new URL(orderPageHref(page, { id: 'one', state: 'sale' }), page)
  assert.ok(sameScope(record, page))
  assert.equal(saleRecordBack(record, '/admin/sales/orders'), `${page.pathname}${page.search}`)
  const bare = new URL(`http://ket.local/admin/sales/orders/one?${scope}&returnTo=/admin/sales/orders`)
  assert.equal(saleRecordBack(bare, '/admin/sales/orders'), `/admin/sales/orders?${scope}`)
})

test('Collection links and filter fields keep every scope value', () => {
  const workspace = new URL(`http://ket.local/admin/sales/collections?${scope}&orderId=order&state=held`)
  const links = linksOf(workspace, null)
  for (const href of [
    proofHref(links, 'one'),
    orderHref(links, 'order'),
    actionHref(links, 'collect'),
    inScope(workspace, '/admin/sales/collections?orderId=order'),
  ])
    assert.ok(sameScope(new URL(href, workspace), workspace), href)
  // A filter of the queue changes its own key, keeps the rest and starts from the first page.
  const paged = new URL(`${workspace.href}&page=3`)
  const filtered = new URL(
    filterHref(new URL(linksOf(paged, null).page, workspace), { state: '' }),
    workspace,
  )
  assert.ok(sameScope(filtered, workspace))
  assert.equal(filtered.searchParams.get('orderId'), 'order')
  assert.equal(filtered.searchParams.has('state'), false)
  assert.equal(filtered.searchParams.has('page'), false)
  assert.deepEqual(scopeFields(workspace).companies, ['a', 'b'])
  // Half of a repeated scope would be another scope, so a one-value control carries none of it.
  assert.deepEqual(singleScopeFields(workspace), { lang: 'vi', company: 'a', branch: 'x' })
})

test('One missing repeated value is another scope', () => {
  const narrowed = new URL('http://ket.local/admin/sales/tags?companies=a')
  assert.ok(!sameScope(narrowed, page))
  assert.ok(sameScope(copyScope(page, narrowed), page))
})
