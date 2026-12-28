import assert from 'node:assert/strict'
import { test } from 'node:test'
import type { MenuNode, ServeContext } from '@faifoapp/ketjs'
import { viewerMenu } from '../packages/faifosuite/src/modules/backend/viewer-menu.ts'

const node = (id: string, children: MenuNode[] = [], path: string | null = `/${id}`): MenuNode =>
  ({ id, label: id, path, children, secondary: false }) as unknown as MenuNode

const tree = () => [
  node('books', [
    node('ledger'),
    node('group', [node('assets'), node('tax')], null),
    node('reports', [node('statements')]),
  ]),
  node('users'),
]
const menus = {
  ledger: { needs: 'a.read' },
  assets: { needs: 'a.read', requires: ['a.setup'] },
  tax: { needs: 'a.read', requires: ['a.setup'] },
  statements: { needs: 'a.read', requires: ['a.read', 'a.setup'] },
  users: { needs: 'a.read', requires: ['a.gone'] },
}

const seenBy = async (allowed: string[], navigation: unknown = { hideRefused: true }) => {
  const asked: string[] = []
  const ctx = {
    navigation,
    menu: async () => tree(),
    live: async () => ({ menus, functions: { 'a.read': {}, 'a.setup': {} } }),
    allows: async (fn: string) => {
      asked.push(fn)
      return allowed.includes(fn)
    },
  } as unknown as ServeContext
  const ids = (nodes: MenuNode[]): string[] => nodes.flatMap((item) => [item.id, ...ids(item.children)])
  const shown = ids(await viewerMenu(ctx, new URL('http://app.test/admin'), {} as never))
  return { shown, asked: asked.sort() }
}

test('the menu leaves out a page whose required reads the viewer may not call', async () => {
  const { shown } = await seenBy(['a.read'])
  // A heading goes with its last entry; one that is a page itself stays.
  assert.deepEqual(shown, ['books', 'ledger', 'reports'])
})

test('a deployment that does not ask for it keeps the menu it had', async () => {
  const whole = ['books', 'ledger', 'group', 'assets', 'tax', 'reports', 'statements', 'users']
  for (const navigation of [null, {}, { rootList: 'always' }]) {
    const { shown, asked } = await seenBy(['a.read'], navigation)
    assert.deepEqual(shown, whole)
    assert.deepEqual(asked, [])
  }
})

test('the menu keeps every entry the viewer can open, and asks for each read once', async () => {
  const { shown, asked } = await seenBy(['a.read', 'a.setup'])
  assert.deepEqual(shown, ['books', 'ledger', 'group', 'assets', 'tax', 'reports', 'statements'])
  assert.deepEqual(asked, ['a.read', 'a.setup'])
})
