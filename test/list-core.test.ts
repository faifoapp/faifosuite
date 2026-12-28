// What every list shares: one read at a time, the pages kept for the queries before, and what may stay on
// screen after a refusal.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { signal } from '@faifoapp/ketjs-view'
import {
  createListCore,
  ListReadError,
  type ListCoreOptions,
} from '../packages/faifosuite/src/ui/client/list-core.ts'

type Read = {
  key: string
  signal: AbortSignal
  answer: (rows: string) => void
  refuse: (status: number) => void
}

/** A list whose query is set by hand and whose server answers when told to. */
const list = (options: Partial<ListCoreOptions<string>> = {}) => {
  const query = signal('a')
  const reads: Read[] = []
  const core = createListCore<string>({
    key: () => query(),
    load: (signal) =>
      new Promise((answer, reject) => {
        reads.push({
          key: query.peek(),
          signal,
          answer,
          refuse: (status) => reject(new ListReadError(status)),
        })
      }),
    rows: '[data-rows]',
    online: () => true,
    ...options,
  })
  return {
    core,
    reads,
    /** Asks for a query and answers it. */
    see: async (key: string, rows: string) => {
      query.set(key)
      const done = core.read()
      reads.at(-1)!.answer(rows)
      await done
    },
    ask: (key: string, fresh = false) => {
      query.set(key)
      return core.read(fresh)
    },
  }
}

test('a read drops the one it replaces, whichever answers last', async (t) => {
  const { core, reads, ask } = list()
  t.after(core.dispose)
  const first = ask('a')
  const second = ask('b')
  assert.equal(reads[0]!.signal.aborted, true)
  reads[1]!.answer('rows of b')
  await second
  reads[0]!.answer('rows of a')
  await first
  assert.equal(core.answer(), 'rows of b')
  assert.equal(core.knows('a'), false, 'a dropped answer is not kept either')
  assert.equal(core.phase(), 'ready')
})

test('a query seen before shows at once and is read again behind it', async (t) => {
  const { core, reads, see, ask } = list()
  t.after(core.dispose)
  await see('a', 'rows of a')
  await see('b', 'rows of b')
  const again = ask('a')
  assert.equal(core.answer(), 'rows of a')
  assert.equal(core.phase(), 'loading')
  assert.equal(core.outdated(), false)
  reads.at(-1)!.answer('newer rows of a')
  await again
  assert.equal(core.answer(), 'newer rows of a')
})

test('the rows of another query are held until the new ones are here', async (t) => {
  const { core, reads, see, ask } = list()
  t.after(core.dispose)
  await see('a', 'rows of a')
  assert.equal(core.stale(), false)
  core.ask(1)
  assert.equal(core.stale(), true, 'the next query is being named')
  core.ask(-1)
  const next = ask('b')
  assert.equal(core.answer(), 'rows of a')
  assert.equal(core.stale(), true)
  reads.at(-1)!.answer('rows of b')
  await next
  assert.equal(core.stale(), false)
})

test('a list whose rows stay open is outdated but never holds them', async (t) => {
  const { core, see, ask } = list({ rows: { openWhileStale: 'the row is its own address' } })
  t.after(core.dispose)
  await see('a', 'rows of a')
  void ask('b')
  assert.equal(core.outdated(), true)
  assert.equal(core.stale(), false)
})

test('a refused reader loses every row, a failed read keeps them', async (t) => {
  const { core, reads, see, ask } = list()
  t.after(core.dispose)
  await see('a', 'rows of a')
  const failing = ask('b')
  reads.at(-1)!.refuse(500)
  await failing
  assert.equal(core.phase(), 'failed')
  assert.equal(core.answer(), 'rows of a')
  const refused = ask('b')
  reads.at(-1)!.refuse(403)
  await refused
  assert.equal(core.phase(), 'denied')
  assert.equal(core.answer(), null)
  assert.equal(core.knows('a'), false)
})

test('a preview shows until the server answers and is not kept as an answer', async (t) => {
  const { core, reads, ask } = list({
    beside: async (source, _signal, offer) => {
      offer('kept on the device')
      return source()
    },
  })
  t.after(core.dispose)
  const reading = ask('a')
  assert.equal(core.answer(), 'kept on the device')
  assert.equal(core.previewing(), true)
  assert.equal(core.knows('a'), false)
  reads.at(-1)!.refuse(500)
  await reading
  assert.equal(core.answer(), null, 'what the server never confirmed goes with the failed read')
})

test('the page the server drew answers its query, and twenty pages are kept', async (t) => {
  const { core, see } = list({ initial: 'drawn' })
  t.after(core.dispose)
  assert.equal(core.phase(), 'ready')
  core.keepInitial()
  assert.equal(core.knows('a'), true)
  for (let page = 1; page <= 20; page++) await see(`page ${page}`, `rows ${page}`)
  assert.equal(core.knows('a'), false, 'the oldest page went')
  assert.equal(core.knows('page 1'), true)
})

test('an ended list reads no more and takes no answer', async () => {
  const { core, reads, ask } = list()
  const reading = ask('a')
  core.dispose()
  reads[0]!.answer('late')
  await reading
  await ask('b')
  assert.equal(reads.length, 1)
})
