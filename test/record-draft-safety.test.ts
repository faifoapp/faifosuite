import assert from 'node:assert/strict'
import { test } from 'node:test'
import { effect, signal } from '@faifoapp/ketjs-view'
import {
  askLayersFirst,
  draftHeld,
  guardLeaving,
  mayLeaveTo,
  whileDraftHeld,
  type LeaveGuard,
} from '../packages/faifosuite/src/ui/client/leave-guard.ts'
import {
  recordDataSince,
  recordDialogBase,
  recordRefusedAsMoved,
} from '../packages/faifosuite/src/ui/client/record-draft-base.ts'
import {
  adoptRecordContext,
  carryRecordDraft,
  recordDialogStep,
  recordDraftFieldChanged,
  recordDraftHasChanges,
  resetRecordDraftFields,
} from '../packages/faifosuite/src/ui/client/record-runtime.tsx'

type Draft = Parameters<typeof carryRecordDraft>[0]
type Rule = { record: { name: string; score: string; version: number } }
const read = (name: string, score: string, version: number): { data: Rule } => ({
  data: { record: { name, score, version } },
})
const empty = (): Draft => ({ values: {}, checks: {}, initialValues: {}, initialChecks: {} })
const typedOver = (record: Rule['record'], values: { name?: string; score?: string }): Draft => ({
  ...empty(),
  values: { name: record.name, score: record.score, ...values },
  initialValues: { name: record.name, score: record.score },
})

/** A form drawn from the record and its draft, as a view draws it with `draft()`. */
const form = (first: { data: Rule }) => {
  const envelope = signal<{ data: Rule } | null>(first)
  const recordDrafts = signal(empty())
  const dialogDrafts = signal(empty())
  const drawn: { name: string; score: string; version: number; edited: boolean }[] = []
  const stop = effect(() => {
    const draft = recordDrafts()
    const { record } = recordDataSince(envelope()!.data, draft.base)
    const field = (name: 'name' | 'score') => {
      draft.initialValues[name] ??= record[name]
      return draft.values[name] ?? record[name]
    }
    drawn.push({
      name: field('name'),
      score: field('score'),
      version: record.version,
      edited: recordDraftHasChanges(draft),
    })
  })
  return { state: { envelope, recordDrafts, dialogDrafts }, drawn, now: () => drawn.at(-1)!, stop }
}

test('a record read again behind a form: in one render, typed text stays and the rest follows', (t) => {
  const first = read('Rule', '50', 1)
  const view = form(first)
  t.after(view.stop)
  const typed = { record: typedOver(first.data.record, { name: 'Mine' }), dialog: empty(), base: first.data }
  adoptRecordContext(view.state, read('Theirs', '77', 2), undefined, typed)
  assert.equal(view.drawn.length, 2, 'the read and its drafts land together')
  assert.deepEqual(view.now(), { name: 'Mine', score: '77', version: 1, edited: true })

  // Read once more: it is still an edit of the read it began on, not of the one in between.
  const { recordDrafts } = view.state
  adoptRecordContext(view.state, read('Theirs', '78', 3), undefined, {
    record: { ...recordDrafts.peek() },
    dialog: empty(),
    base: view.state.envelope.peek()!.data,
  })
  assert.deepEqual(view.now(), { name: 'Mine', score: '78', version: 1, edited: true })

  // Told that the record moved, the reader sends what they typed over its new version.
  const { base: _, ...agreed } = recordDrafts.peek()
  adoptRecordContext(view.state, read('Theirs', '79', 4), undefined, { record: agreed, dialog: empty() })
  assert.deepEqual(view.now(), { name: 'Mine', score: '79', version: 4, edited: true })
})

test('a form nobody typed in follows the new read whole, its version included', (t) => {
  const first = read('Rule', '50', 1)
  const view = form(first)
  t.after(view.stop)
  // Captured on the way, by a tab switch say, and left as the record gave it.
  adoptRecordContext(view.state, read('Theirs', '77', 2), undefined, {
    record: typedOver(first.data.record, {}),
    dialog: empty(),
    base: first.data,
  })
  assert.deepEqual(view.now(), { name: 'Theirs', score: '77', version: 2, edited: false })
})

test('a draft carried under a new read is an edit only where it differs from that read', () => {
  const { record } = read('Rule', '50', 1).data
  const carried = carryRecordDraft(typedOver(record, { name: 'Theirs' }), { record })
  assert.deepEqual(carried.values, { name: 'Theirs' })
  carried.initialValues.name ??= 'Theirs'
  assert.equal(recordDraftHasChanges(carried), false, 'both typed the same')
  assert.equal(
    recordDraftHasChanges({ ...carried, values: { name: 'Rule' } }),
    true,
    'typed back to what it held before the other person: that would undo their change',
  )
  assert.equal(
    resetRecordDraftFields(carryRecordDraft(typedOver(record, { name: 'x' }), 1), ['name']).base,
    undefined,
  )
  // One box of a group ticked: its siblings keep what they were compared with.
  const boxes = carryRecordDraft({
    ...empty(),
    values: { tags: 'a', note: '' },
    initialValues: { tags: 'a', note: '' },
    checks: { 'tags\u0000a': true, 'tags\u0000b': false },
    initialChecks: { 'tags\u0000a': false, 'tags\u0000b': false },
  })
  assert.deepEqual(boxes.checks, { 'tags\u0000a': true, 'tags\u0000b': false })
  assert.deepEqual(boxes.initialChecks, { 'tags\u0000b': false })
  assert.equal('note' in boxes.values, false)
})

test('the versions a draft is sent with come from the read it began on, the content from the last', () => {
  const base = {
    revision: 3,
    record: { id: 'r', name: 'Old', version: 1, revisionId: 'a', policyHash: 'x' },
    lines: [
      { id: '1', revision: 1, qty: 1 },
      { id: '2', revision: 5, qty: 2 },
    ],
  }
  const latest = {
    revision: 4,
    record: { id: 'r', name: 'New', version: 2, revisionId: 'b', policyHash: 'y' },
    lines: [
      { id: '3', revision: 1, qty: 9 },
      { id: '1', revision: 2, qty: 7 },
    ],
  }
  const since = recordDataSince(latest, base)
  assert.deepEqual(since, {
    revision: 3,
    record: { id: 'r', name: 'New', version: 1, revisionId: 'a', policyHash: 'x' },
    lines: [
      { id: '3', revision: 1, qty: 9 },
      { id: '1', revision: 1, qty: 7 },
    ],
  })
  assert.equal(recordDataSince(latest, base), since, 'the same object for the same read, so views compare it')
  assert.equal(latest.record.version, 2, 'the read itself is untouched')
  assert.equal(recordDataSince(latest, undefined), latest)
  assert.equal(recordDataSince(latest, structuredClone(latest)), latest, 'same versions: nothing to replace')
})

test('a refusal says the record moved by its code or by the version field it names', () => {
  const says = (code: string, field: string | null = null) => recordRefusedAsMoved({ code, field })
  for (const code of ['conflict', 'versionConflict', 'sale.error.orderChanged', 'stale-function'])
    assert.equal(says(code), true, code)
  assert.equal(says('invalid', 'expectedRevision'), true)
  for (const code of ['required', 'idempotencyConflict', 'recordModal.saveFailed', 'unchanged'])
    assert.equal(says(code, 'name'), false, code)
})

test('what a dialog took over from its record keeps the read it was typed over', () => {
  const [first, second] = [{ version: 1 }, { version: 2 }]
  assert.equal(recordDialogBase({}, { base: first }, true), first, 'carried in, untouched in the dialog')
  assert.equal(recordDialogBase({ base: second }, { base: first }, true), first, 'typed there earlier')
  assert.equal(recordDialogBase({ base: second }, {}, true), second)
  assert.equal(recordDialogBase({}, { base: first }, false), undefined, 'an unrelated edit under the dialog')
  const { record } = read('Rule', '50', 1).data
  assert.equal(recordDraftFieldChanged(typedOver(record, { name: 'Mine' }), 'name'), true)
  assert.equal(recordDraftFieldChanged(typedOver(record, {}), 'name'), false)
  assert.equal(recordDraftFieldChanged(empty(), 'name'), false)
})

test('leaving the document is asked for every guard, unless the router has already asked', () => {
  const document = shell()
  const lifetime = new AbortController()
  let dirty = true
  const unload = () => !document.defaultView!.dispatchEvent(new Event('beforeunload', { cancelable: true }))
  guardLeaving(document, holder([], 'record', { dirty: () => dirty }), lifetime.signal)
  assert.equal(unload(), true)
  dirty = false
  assert.equal(unload(), false)

  // Agreed, then the shell cannot swap the page: it says so and loads the document.
  document.dispatchEvent(new Event('ket:navigation-start'))
  dirty = true
  document.dispatchEvent(new Event('ket:navigation-error'))
  assert.equal(unload(), false, 'one question for one departure')
  document.dispatchEvent(new Event('ket:navigation-complete'))
  assert.equal(unload(), true)

  // The page read again under a draft nobody gave up.
  document.dispatchEvent(new Event('ket:navigation-start'))
  document.dispatchEvent(new Event('ket:navigation-error'))
  assert.equal(unload(), true)
  lifetime.abort()
  assert.equal(unload(), false)
})

test('a step between a page and its own dialog is told from one that leaves the page', () => {
  const at = (query: string) => `http://ket.local/admin/orders/o1${query}`
  assert.equal(recordDialogStep(at('?lang=vi&dialog=line&dialogId=4'), at('?lang=vi')), true)
  assert.equal(recordDialogStep(at(''), at('?dialog=line')), true)
  assert.equal(recordDialogStep(at('?tab=lines'), at('?dialog=line')), false)
  assert.equal(recordDialogStep(at('?dialog=line'), 'http://ket.local/admin/orders'), false)
  assert.equal(recordDialogStep(at(''), at('')), false)
})

const shell = () => {
  const window = new EventTarget()
  return Object.assign(new EventTarget(), {
    defaultView: window,
    location: { href: 'http://ket.local/list' },
  }) as unknown as Document
}
const holder = (log: string[], name: string, guard: Partial<LeaveGuard> = {}): LeaveGuard => ({
  dirty: () => true,
  loses: () => true,
  ask: async () => {
    log.push(`${name} asks`)
    return true
  },
  release: () => log.push(`${name} goes`),
  ...guard,
})
const to = new URL('http://ket.local/other')

test('leaving asks once for every draft on screen, from the layer on top', async () => {
  const document = shell()
  const lifetime = new AbortController()
  const { signal } = new AbortController()
  const log: string[] = []
  guardLeaving(document, holder(log, 'modal', { over: true }), lifetime.signal)
  guardLeaving(document, holder(log, 'page'), lifetime.signal)
  guardLeaving(document, holder(log, 'clean', { dirty: () => false }), lifetime.signal)
  guardLeaving(document, holder(log, 'kept', { loses: () => false }), lifetime.signal)
  assert.equal(await mayLeaveTo(document, { to, mode: 'push', signal }), true)
  assert.deepEqual(log, ['modal asks', 'modal goes', 'page goes'])

  log.length = 0
  const only = new AbortController()
  const other = shell()
  guardLeaving(other, holder(log, 'no', { ask: async () => false }), only.signal)
  assert.equal(await mayLeaveTo(other, { to, mode: 'pop', signal }), false)
  assert.deepEqual(log, [], 'a declined question releases nothing')
  only.abort()
  assert.equal(draftHeld(other), false, 'a layer that is gone holds nothing')
  assert.equal(await mayLeaveTo(other, { to, mode: 'pop', signal }), true)

  const overtaken = new AbortController()
  const answer = mayLeaveTo(document, { to, mode: 'pop', signal: overtaken.signal })
  overtaken.abort()
  assert.equal(await answer, false, 'an answer to a step that was overtaken moves nobody')
  assert.deepEqual(log, ['modal asks'])
  lifetime.abort()
})

test('the router has a guard only while a draft is held, and keeps the one it was shown', async () => {
  const document = shell()
  const lifetime = new AbortController()
  let dirty = false
  guardLeaving(document, holder([], 'form', { dirty: () => dirty }), lifetime.signal)
  type Router = { beforeLeave?: (change: object) => Promise<boolean> }
  const router = whileDraftHeld<Router>(document, {})
  const shown = () => router.beforeLeave
  assert.equal(shown(), undefined, 'nothing to lose: Back is one step')
  dirty = true
  assert.ok(shown())
  // Saved while the shell was putting the address back: it still calls what it saw.
  dirty = false
  assert.equal(await shown()!({ to, mode: 'pop', signal: new AbortController().signal }), true)
  assert.equal(shown(), undefined)
  lifetime.abort()
})

test('a list under a dialog with a draft does not take the history step first', () => {
  const document = shell()
  const lifetime = new AbortController()
  let dirty = true
  let taken = 0
  askLayersFirst(document, lifetime.signal)
  document.defaultView!.addEventListener('ket:popstate', () => taken++)
  guardLeaving(document, holder([], 'modal', { over: true, dirty: () => dirty }), lifetime.signal)
  const step = () => document.defaultView!.dispatchEvent(new Event('ket:popstate', { cancelable: true }))
  assert.equal(step(), true, 'left to the shell, which asks')
  assert.equal(taken, 0)
  dirty = false
  step()
  assert.equal(taken, 1, 'nothing typed: the list answers as before')
  lifetime.abort()
})
