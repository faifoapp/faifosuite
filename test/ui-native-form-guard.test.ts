import assert from 'node:assert/strict'
import { test } from 'node:test'
import { renderToString } from '@faifoapp/ketjs-view'
import { mayLeaveTo } from '../packages/faifosuite/src/ui/client/leave-guard.ts'
import { recordForm } from '../packages/faifosuite/src/ui/form.tsx'
import {
  installNativeFormGuard,
  nativeFormValues,
} from '../packages/faifosuite/src/ui/client/native-form-guard.ts'

class Form extends EventTarget {
  dataset = { unsavedPrompt: 'Discard draft?', initialDraft: '' }
  elements = [
    { tagName: 'INPUT', name: 'productId', type: 'hidden', value: 'first' },
    { tagName: 'TEXTAREA', name: 'notes', type: 'textarea', value: 'Original' },
  ]
  islands: Array<{ childElementCount: number; contains?: (element: unknown) => boolean }> = []
  closest() {
    return null
  }
  querySelectorAll() {
    return this.islands
  }
}

test('compatibility forms opt into the same native guard and mark server-retained drafts', () => {
  const options = {
    action: '/admin/hospitality/buildings/synthetic',
    fields: [{ name: 'name', value: 'Attempted name', label: 'Name' }],
    submit: 'Save',
    submitVariant: 'primary' as const,
  }
  const untouched = renderToString(recordForm(options))
  assert.doesNotMatch(untouched, /data-unsaved-prompt/)
  assert.doesNotMatch(untouched, /data-initial-draft/)
  const refused = renderToString(
    recordForm({ ...options, unsavedPrompt: 'Discard changes?', initialDraft: true }),
  )
  assert.match(refused, /data-unsaved-prompt="Discard changes\?"/)
  assert.match(refused, /data-initial-draft="true"/)
  assert.match(refused, /value="Attempted name"/)
})
class Anchor {
  target = ''
  href = 'http://local/other'
  closest() {
    return this
  }
  hasAttribute() {
    return false
  }
}
const dispatch = (target: EventTarget, type: string, origin: unknown) => {
  const event = new Event(type, { cancelable: true })
  Object.defineProperties(event, { target: { value: origin }, button: { value: 0 } })
  target.dispatchEvent(event)
  return event
}

test('native draft guard retains changed hidden relations across declined links/history and permits the form submit', async (t) => {
  const keys = [
    'window',
    'document',
    'Element',
    'location',
    'history',
    'MutationObserver',
    'confirm',
  ] as const
  const descriptors = keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const)
  const form = new Form(),
    forms = [form],
    window = new EventTarget(),
    document = Object.assign(new EventTarget(), { body: {}, querySelectorAll: () => forms })
  const location = { href: 'http://local/prepare' },
    history = {
      state: { original: true },
      pushState(state: unknown, _title: string, url: string) {
        this.state = state as typeof this.state
        location.href = url
      },
    }
  let deferred: Promise<boolean> | undefined
  let accepted = false,
    prompts = 0,
    disconnected = false,
    rescan = () => {}
  const replacements = {
    window,
    document,
    Element: Anchor,
    location,
    history,
    MutationObserver: class {
      constructor(callback: () => void) {
        rescan = callback
      }
      observe() {}
      disconnect() {
        disconnected = true
      }
    },
    confirm: () => {
      prompts++
      return accepted
    },
  }
  for (const [key, value] of Object.entries(replacements))
    Object.defineProperty(globalThis, key, { value, configurable: true })
  const lifetime = new AbortController(),
    cleanup = installNativeFormGuard(document as unknown as Document, lifetime.signal, {
      ask: () => {
        prompts++
        return deferred ?? Promise.resolve(accepted)
      },
      navigation: {
        navigate: async (href) => {
          location.href = String(href)
        },
      },
    })
  t.after(() => {
    lifetime.abort()
    cleanup()
    for (const [key, descriptor] of descriptors) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
    }
  })
  const anchor = new Anchor()
  assert.equal(dispatch(document, 'click', anchor).defaultPrevented, false)
  assert.equal(prompts, 0)
  location.href = 'http://local/prepare?stay=two'
  document.dispatchEvent(new Event('ket:navigation-complete'))
  form.elements[0]!.value = 'second'
  assert.equal(dispatch(document, 'click', anchor).defaultPrevented, true)
  assert.equal(form.elements[0]!.value, 'second')
  await Promise.resolve()
  // Back is the shell's: it puts the address back and asks here, so the form writes no history.
  assert.equal(dispatch(document, 'ket:popstate', document).defaultPrevented, false)
  const leaving = () =>
    mayLeaveTo(document as unknown as Document, {
      to: new URL('http://local/list'),
      mode: 'pop',
      signal: new AbortController().signal,
    })
  const asked = prompts
  assert.equal(await leaving(), false)
  assert.equal(prompts, asked + 1)
  assert.equal(location.href, 'http://local/prepare?stay=two')
  assert.equal(form.elements[0]!.value, 'second')
  await Promise.resolve()
  assert.equal(dispatch(window, 'beforeunload', window).defaultPrevented, true)
  assert.equal(
    dispatch(document, 'submit', {}).defaultPrevented,
    true,
    'other forms cannot discard the draft',
  )
  await Promise.resolve()
  const prior = prompts
  assert.equal(dispatch(document, 'submit', form).defaultPrevented, false)
  await Promise.resolve()
  assert.equal(prompts, prior, 'own valid submit does not ask to discard')
  assert.equal(dispatch(window, 'beforeunload', window).defaultPrevented, false)
  document.dispatchEvent(new Event('ket:navigation-error'))
  assert.equal(
    dispatch(window, 'beforeunload', window).defaultPrevented,
    true,
    'failed navigation restores guard',
  )
  form.elements[0]!.value = 'first'
  assert.equal(
    dispatch(document, 'click', anchor).defaultPrevented,
    false,
    'restoring original value is clean',
  )
  form.elements[1]!.value = 'Modified'
  accepted = true
  assert.equal(dispatch(document, 'click', anchor).defaultPrevented, true)
  await Promise.resolve()
  assert.equal(location.href, anchor.href)
  assert.equal(
    dispatch(window, 'beforeunload', window).defaultPrevented,
    false,
    'accepted departure is not prompted twice',
  )
  // A form drawn in the client is captured before its islands bring their controls.
  for (const typed of [false, true]) {
    const drawn = new Form()
    const lines = { tagName: 'INPUT', name: 'lines', type: 'hidden', value: '[]' }
    const island = {
      childElementCount: 0,
      contains: (element: unknown) => element === lines,
    }
    drawn.islands = [island]
    forms[0] = drawn
    rescan()
    // Reaching the form is no draft by itself; what was typed there is.
    dispatch(document, 'pointerdown', { form: drawn })
    if (typed) drawn.elements[1]!.value = 'Typed before the lines came'
    drawn.elements.push(lines)
    island.childElementCount = 1
    rescan()
    accepted = false
    anchor.href = 'http://local/after-lines'
    assert.equal(
      dispatch(document, 'click', anchor).defaultPrevented,
      typed,
      typed ? 'what was typed first is still a draft' : 'controls an island brings are not a draft',
    )
    await Promise.resolve()
    lines.value = '[1]'
    assert.equal(dispatch(document, 'click', anchor).defaultPrevented, true, 'changed lines are a draft')
    await Promise.resolve()
  }
  const retained = new Form()
  retained.dataset.initialDraft = 'true'
  forms[0] = retained
  rescan()
  accepted = false
  anchor.href = 'http://local/next'
  assert.equal(
    dispatch(document, 'click', anchor).defaultPrevented,
    true,
    'server-retained refused values are already an unsaved draft',
  )
  await Promise.resolve()
  // A form session sends without leaving, so sending approves no unload until the document is recorded.
  const session = retained.dataset as Record<string, string>
  document.dispatchEvent(new Event('ket:navigation-complete'))
  assert.equal(await leaving(), false, 'Back asks about them as a link does')
  session.formSession = 'open'
  dispatch(document, 'submit', retained)
  await Promise.resolve()
  assert.equal(dispatch(window, 'beforeunload', window).defaultPrevented, true, 'an open session is a draft')
  session.formSession = 'committed'
  assert.equal(await leaving(), true, 'Back does not ask about a recorded form')
  assert.equal(dispatch(document, 'click', anchor).defaultPrevented, false, 'a recorded form is not')
  assert.equal(dispatch(window, 'beforeunload', window).defaultPrevented, false)
  delete session.formSession
  let answer!: (accepted: boolean) => void
  deferred = new Promise<boolean>((resolve) => {
    answer = resolve
  })
  const priorLocation = location.href
  assert.equal(dispatch(document, 'click', anchor).defaultPrevented, true)
  retained.elements[1]!.value = 'A newer draft'
  answer(true)
  await Promise.resolve()
  assert.equal(location.href, priorLocation, 'a stale answer cannot discard a newer draft')
  deferred = new Promise<boolean>((resolve) => {
    answer = resolve
  })
  dispatch(document, 'click', anchor)
  lifetime.abort()
  answer(true)
  await Promise.resolve()
  assert.equal(location.href, priorLocation, 'an aborted owner cannot navigate after a reply')
  cleanup()
  assert.equal(disconnected, true)
})

test('native draft values include canonical dates and selection changes, excluding unnamed presentation controls', () => {
  const form = new Form()
  const base = nativeFormValues(form as unknown as HTMLFormElement)
  form.elements.push({ tagName: 'INPUT', name: '', type: 'text', value: 'Formatted date' })
  assert.equal(nativeFormValues(form as unknown as HTMLFormElement), base)
  form.elements.push({ tagName: 'INPUT', name: 'serviceDate', type: 'hidden', value: '2026-10-14' })
  const before = nativeFormValues(form as unknown as HTMLFormElement)
  form.elements.at(-1)!.value = '2026-10-15'
  assert.notEqual(nativeFormValues(form as unknown as HTMLFormElement), before)
})

test('fields an island brings to a form are not a draft, unless the reader was already typing', (t) => {
  const keys = ['window', 'document', 'Element', 'location', 'history', 'MutationObserver'] as const
  const descriptors = keys.map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const)
  const [mounted, typed, plain] = [new Form(), new Form(), new Form()]
  for (const form of [mounted, typed]) form.islands = [{ childElementCount: 0 }]
  let shown = [mounted]
  let rescan = () => {}
  const document = Object.assign(new EventTarget(), { body: {}, querySelectorAll: () => shown })
  const replacements = {
    window: new EventTarget(),
    document,
    Element: Anchor,
    location: { href: 'http://local/new' },
    history: { state: null, pushState() {} },
    MutationObserver: class {
      constructor(callback: () => void) {
        rescan = callback
      }
      observe() {}
      disconnect() {}
    },
  }
  for (const [key, value] of Object.entries(replacements))
    Object.defineProperty(globalThis, key, { value, configurable: true })
  const lifetime = new AbortController()
  const cleanup = installNativeFormGuard(document as unknown as Document, lifetime.signal, {
    ask: () => Promise.resolve(false),
  })
  t.after(() => {
    lifetime.abort()
    cleanup()
    for (const [key, descriptor] of descriptors)
      if (descriptor) Object.defineProperty(globalThis, key, descriptor)
      else Reflect.deleteProperty(globalThis, key)
  })
  const leaves = () => !dispatch(document, 'click', new Anchor()).defaultPrevented
  const mount = (form: Form) => {
    form.elements.push({ tagName: 'INPUT', name: 'lines', type: 'hidden', value: '[]' })
    form.islands = [{ childElementCount: 1 }]
    rescan()
  }

  mount(mounted)
  assert.equal(leaves(), true)
  // Once the islands are in, a change that needs no typing is a draft as before.
  mounted.elements[2]!.value = '[1]'
  rescan()
  assert.equal(leaves(), false)

  shown = [typed]
  rescan()
  typed.elements[1]!.value = 'Typed before the island'
  dispatch(document, 'keydown', { form: typed })
  mount(typed)
  assert.equal(leaves(), false)

  shown = [plain]
  rescan()
  plain.elements.push({ tagName: 'INPUT', name: 'late', type: 'hidden', value: 'x' })
  rescan()
  assert.equal(leaves(), false)
})
