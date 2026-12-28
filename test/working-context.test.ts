import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  announceContextChange,
  contextChanges,
  onContextChange,
  readInContext,
} from '../packages/faifosuite/src/ui/client/working-context.ts'

test('a read is made again when another tab changes the company before its answer', async (t) => {
  assert.equal(contextChanges(), 0, 'a server has no other tab')
  const window = new EventTarget()
  const written: string[] = []
  const names = ['document', 'addEventListener', 'localStorage'] as const
  const kept = names.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const)
  t.after(() => {
    for (const [name, own] of kept)
      if (own) Object.defineProperty(globalThis, name, own)
      else Reflect.deleteProperty(globalThis, name)
  })
  const stand = (name: string, value: unknown) =>
    Object.defineProperty(globalThis, name, { value, configurable: true, writable: true })
  const page = { cookie: 'other=1' }
  stand('document', page)
  stand('addEventListener', window.addEventListener.bind(window))
  stand('localStorage', { setItem: (key: string) => written.push(key) })
  const stored = (key: string) => window.dispatchEvent(Object.assign(new Event('storage'), { key }))

  announceContextChange()
  const [key] = written
  assert.ok(key)

  let company = 'one'
  let reads = 0
  const read = async () => {
    reads++
    const answer = company
    await Promise.resolve()
    return answer
  }
  assert.equal(await readInContext(read), 'one')
  assert.equal(reads, 1)

  const late = readInContext(read)
  company = 'two'
  stored(key)
  assert.equal(await late, 'two')
  assert.equal(reads, 3, 'the answer of the company before is read once more')

  // The server names the change before any tab can tell of it.
  const early = readInContext(read)
  company = 'three'
  page.cookie = 'other=1; faifosuite_context=first'
  assert.equal(await early, 'three')
  assert.equal(reads, 5)
  assert.equal(await readInContext(read), 'three')
  assert.equal(reads, 6, 'a change is counted once')
  page.cookie = 'other=2; faifosuite_context=first'

  const other = readInContext(read)
  stored('something-else')
  await other
  assert.equal(reads, 7)

  // One change is told of up to three times; an idle page hears it once.
  const idle = new AbortController()
  let heard = 0
  onContextChange(() => heard++, idle.signal)
  stored(key)
  assert.equal(heard, 0, 'the picker was opened, and nothing changed')
  page.cookie = 'faifosuite_context=second'
  assert.equal(
    contextChanges() > 0,
    true,
    'a read that saw the change first takes nothing from the idle page',
  )
  stored('something-else')
  assert.equal(heard, 0)
  stored(key)
  stored(key)
  assert.equal(heard, 1)
  page.cookie = 'faifosuite_context=third'
  stored(key)
  assert.equal(heard, 2)
  page.cookie = ''
  stored(key)
  stored(key)
  assert.equal(heard, 4, 'without a name every word counts')
  idle.abort()
  stored(key)
  assert.equal(heard, 4)

  await assert.rejects(
    readInContext(async () => {
      stored(key)
      throw new Error('refused')
    }),
    /refused/,
  )
})
