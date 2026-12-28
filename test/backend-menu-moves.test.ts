import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { MenuNode } from '@faifoapp/ketjs'
import { moveEntries } from '../packages/faifosuite/src/modules/backend/viewer-menu.ts'

const node = (id: string, children: MenuNode[] = [], active = false): MenuNode =>
  ({ id, label: id, path: children.length ? undefined : `/${id}`, children, active }) as never
const shown = (tree: MenuNode[]) =>
  Object.fromEntries(tree[0]!.children.map((heading) => [heading.id, heading.children.map(({ id }) => id)]))

const sales = node('admin.sale', [node('sale.tags'), node('sale.paymentMethods', [], true)], true)
const accounting = node('admin.accounting', [
  node('accounting.accounts'),
  node('accounting.journals'),
  node('accounting.taxes'),
])

test('payment methods stand right after the journals where the viewer has accounting settings', () => {
  const tree = moveEntries([node('admin', [sales, accounting], true)])
  assert.deepEqual(shown(tree), {
    'admin.sale': ['sale.tags'],
    'admin.accounting': [
      'accounting.accounts',
      'accounting.journals',
      'sale.paymentMethods',
      'accounting.taxes',
    ],
  })
  // The open entry takes its heading's light with it.
  assert.deepEqual(
    tree[0]!.children.map(({ active }) => active),
    [false, true],
  )
})

test('payment methods stay under Sales without accounting settings, and an emptied block is not drawn', () => {
  assert.deepEqual(shown(moveEntries([node('admin', [sales])])), {
    'admin.sale': ['sale.tags', 'sale.paymentMethods'],
  })
  const alone = node('admin.sale', [node('sale.paymentMethods')])
  assert.deepEqual(Object.keys(shown(moveEntries([node('admin', [alone, accounting])]))), [
    'admin.accounting',
  ])
})
