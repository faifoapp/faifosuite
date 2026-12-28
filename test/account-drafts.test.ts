import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { afterEach, beforeEach, test } from 'node:test'
import { signedOutCookie } from '../packages/faifosuite/src/draft-owner.ts'
import {
  type AccountDrafts,
  forgetSignedOut,
  openAccountDrafts,
} from '../packages/faifosuite/src/ui/client/account-drafts.ts'
import {
  announceAppCacheLogout,
  installAppCacheSignOut,
  onAppCacheLogout,
} from '../packages/faifosuite/src/ui/client/app-cache.ts'

const kept = new Map<string, string>()
const before = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
const events = new EventTarget()
/** The cookies of the browser, by name as it keeps them. */
const jar = new Map<string, string>()
const setCookie = (line: string) => {
  const [, name, value] = /^([^=;]+)=([^;]*)/u.exec(line)!
  if (/;\s*Max-Age=0/iu.test(line)) jar.delete(name!)
  else jar.set(name!, value!)
}
/** The answer of a server that ended the session of `owner`. */
const answered = (owner: string) => setCookie(signedOutCookie(owner))
for (const name of ['addEventListener', 'removeEventListener', 'dispatchEvent'] as const)
  Object.defineProperty(globalThis, name, { value: events[name].bind(events), configurable: true })
beforeEach(() => {
  kept.clear()
  jar.clear()
  setCookie('theme=dark; Path=/')
  Object.defineProperty(globalThis, 'document', {
    value: {
      get cookie() {
        return [...jar].map((pair) => pair.join('=')).join('; ')
      },
      set cookie(line: string) {
        setCookie(line)
      },
    },
    configurable: true,
  })
  const storage = {
    get length() {
      return kept.size
    },
    key: (index: number) => [...kept.keys()][index] ?? null,
    getItem: (key: string) => kept.get(key) ?? null,
    setItem: (key: string, value: string) => void kept.set(key, value),
    removeItem: (key: string) => void kept.delete(key),
  }
  Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true })
  Object.defineProperty(globalThis, 'window', {
    value: Object.assign(new EventTarget(), { localStorage: storage }),
    configurable: true,
  })
})
afterEach(() => {
  if (before) Object.defineProperty(globalThis, 'localStorage', before)
  else Reflect.deleteProperty(globalThis, 'localStorage')
  Reflect.deleteProperty(globalThis, 'window')
  Reflect.deleteProperty(globalThis, 'document')
})

/** One person of one tenant, unless a test signs the same person in to several. */
const ownerOf = (account: string, space = 'shop') =>
  createHash('sha256').update(`owner:${space}:${account}`).digest('base64url')
/** What the server gives a session of `account`: the same after every sign-in. */
const sessionOf = (account: string, space = 'shop') => ({
  account,
  draftOwner: ownerOf(account, space),
  draftSpace: space,
  draftKey: createHash('sha256').update(`${space}:${account}`).digest('base64url'),
})
const open = async (account: string, space?: string): Promise<AccountDrafts> => {
  const drafts = await openAccountDrafts(sessionOf(account, space))
  assert.ok(drafts)
  return drafts
}
/** Encryption ends a moment after `setItem` returned. */
const written = () => new Promise((resolve) => setTimeout(resolve, 20))
const noteOf = async (account: string) => (await open(account)).getItem('note')
const fill = async () => {
  for (const account of ['a', 'b']) (await open(account)).setItem('note', `of ${account}`)
  kept.set('theme', 'dark')
  await written()
}
const everything = () => JSON.stringify([...kept])

test('a draft is read back by its own account alone, and the machine holds no word of it', async () => {
  const mine = await open('a')
  mine.setItem('note', 'Giá riêng cho chị')
  assert.equal(mine.getItem('note'), 'Giá riêng cho chị', 'read back at once')
  await written()
  assert.equal(await noteOf('a'), 'Giá riêng cho chị', 'after the next sign-in too')
  assert.equal(await noteOf('b'), null)
  assert.doesNotMatch(everything(), /Giá riêng/u)
  // The storage key says whose it is; another account's key still does not open it.
  const other = { ...sessionOf('a'), draftKey: sessionOf('b').draftKey }
  assert.equal((await openAccountDrafts(other))?.getItem('note'), null)
})

test('one account of two tenants keeps two sets of drafts', async () => {
  ;(await open('a', 'shop')).setItem('note', 'of the shop')
  await written()
  const spa = await open('a', 'spa')
  assert.equal(spa.getItem('note'), null)
  spa.setItem('note', 'of the spa')
  await written()
  assert.equal((await open('a', 'shop')).getItem('note'), 'of the shop')
})

test('nothing is kept without a key from the server', async () => {
  assert.equal(await openAccountDrafts({}), null)
  assert.equal(
    await openAccountDrafts({ account: 'a', draftOwner: 'o', draftSpace: 's', draftKey: 'short' }),
    null,
  )
  assert.equal(await openAccountDrafts({ ...sessionOf('a'), draftOwner: undefined }), null)
})

test('the last write of a draft wins, a removal included, and a full storage refuses it', async () => {
  const drafts = await open('a')
  for (const text of ['G', 'Gi', 'Giá']) drafts.setItem('note', text)
  await written()
  assert.equal(await noteOf('a'), 'Giá')
  drafts.setItem('note', 'Giá 2')
  drafts.removeItem('note')
  await written()
  assert.equal(await noteOf('a'), null)
  localStorage.setItem = () => {
    throw new DOMException('full', 'QuotaExceededError')
  }
  assert.throws(() => drafts.setItem('note', 'Giá 3'))
  assert.equal(drafts.getItem('note'), null, 'the page does not promise a text it could not keep')
})

test('a tab follows what another tab of the same reader wrote', async () => {
  const [first, second] = [await open('a'), await open('a')]
  first.setItem('note', 'Từ tab kia')
  await written()
  const [key, newValue] = [...kept].find(([name]) => name.endsWith(':note'))!
  const heard = (newValue: string | null) =>
    globalThis.dispatchEvent(Object.assign(new Event('storage'), { key, newValue }))
  heard(newValue)
  await written()
  assert.equal(second.getItem('note'), 'Từ tab kia')
  heard(null)
  await written()
  assert.equal(second.getItem('note'), null)
})

test('a draft of one tab is encrypted there, and goes with the sign-out of its account', async () => {
  const tab = new Map<string, string>()
  const own = Object.getOwnPropertyDescriptor(globalThis, 'sessionStorage')
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: {
      get length() {
        return tab.size
      },
      key: (index: number) => [...tab.keys()][index] ?? null,
      getItem: (key: string) => tab.get(key) ?? null,
      setItem: (key: string, value: string) => void tab.set(key, value),
      removeItem: (key: string) => void tab.delete(key),
    },
    configurable: true,
  })
  try {
    for (const account of ['a', 'b'])
      (await openAccountDrafts(sessionOf(account), 'sessionStorage'))!.setItem('note', `of ${account}`)
    await written()
    assert.equal(kept.size, 0, 'nothing reaches the storage other tabs read')
    assert.equal(tab.size, 2)
    assert.doesNotMatch(JSON.stringify([...tab]), /of a|of b/u)
    answered(ownerOf('a'))
    forgetSignedOut()
    const left = async (account: string) =>
      (await openAccountDrafts(sessionOf(account), 'sessionStorage'))!.getItem('note')
    assert.equal(await left('a'), null)
    assert.equal(await left('b'), 'of b')
  } finally {
    if (own) Object.defineProperty(globalThis, 'sessionStorage', own)
    else Reflect.deleteProperty(globalThis, 'sessionStorage')
  }
})

test('a sign-out deletes the drafts of the owner the server names, and only once', async () => {
  await fill()
  // Two tenants may each have an account named `a`.
  ;(await open('a', 'spa')).setItem('note', 'of the other a')
  await written()
  announceAppCacheLogout()
  assert.equal(await noteOf('a'), 'of a', 'the page alone does not know whose session ends')
  answered(ownerOf('a'))
  forgetSignedOut()
  assert.equal(await noteOf('a'), null)
  assert.equal(await noteOf('b'), 'of b')
  assert.equal((await open('a', 'spa')).getItem('note'), 'of the other a')
  assert.equal(kept.get('theme'), 'dark')
  assert.equal(document.cookie, 'theme=dark')
  // The same person signed in again.
  ;(await open('a')).setItem('note', 'new')
  await written()
  forgetSignedOut()
  assert.equal(await noteOf('a'), 'new')
})

test('drafts no page could delete at the sign-out go before the next reader opens any', async () => {
  await fill()
  answered(ownerOf('a'))
  assert.equal(await noteOf('b'), 'of b')
  assert.ok(![...kept.keys()].some((key) => key.includes(ownerOf('a'))))
  assert.equal(await noteOf('a'), null)
  for (const forged of ['', 'x', `${ownerOf('b')}x`]) {
    answered(forged)
    assert.equal(await noteOf('b'), 'of b', `"${forged}" names nobody`)
  }
})

test('sign-outs that follow each other with no page between them are all carried out', async () => {
  await fill()
  ;(await open('c')).setItem('note', 'of c')
  await written()
  const told: unknown[] = []
  const { setItem } = localStorage
  localStorage.setItem = (key, value) => {
    if (key === 'faifosuite:cache-logout') told.push(JSON.parse(value).owner)
    setItem(key, value)
  }
  for (const account of ['a', 'b', 'a']) answered(ownerOf(account))
  assert.equal(await noteOf('c'), 'of c')
  assert.equal(await noteOf('a'), null)
  assert.equal(await noteOf('b'), null)
  assert.deepEqual(told, [ownerOf('a'), ownerOf('b')], 'the other tabs hear of each')
  assert.equal(document.cookie, 'theme=dark')
})

/** The sign-out form of the page, before a server that ends the session of `signedIn`. */
const pressSignOut = async (fetched: () => Promise<Response>) => {
  const page = new EventTarget()
  const steps: string[] = []
  const form = {
    action: 'https://shop.test/logout',
    getAttribute: (name: string) => (name === 'data-ui' ? 'signout' : null),
    closest: () => form,
    submit: () => void steps.push('form'),
  }
  const before = globalThis.fetch
  globalThis.fetch = (async (path: string, init: RequestInit) => {
    steps.push(`${init.method} ${path}`)
    return fetched()
  }) as typeof fetch
  try {
    // Several modules of one page listen.
    for (let module = 0; module < 2; module++)
      installAppCacheSignOut(page as unknown as Document, new AbortController().signal)
    const submit = new Event('submit', { cancelable: true })
    Object.defineProperty(submit, 'target', { value: form })
    page.dispatchEvent(submit)
    assert.ok(submit.defaultPrevented)
    await written()
  } finally {
    globalThis.fetch = before
  }
  return steps
}

test('the sign-out form deletes the drafts of whoever the server signed out, then goes to its page', async () => {
  await fill()
  // The page is an older reader's; the session is of `b` by now.
  const steps = await pressSignOut(async () => {
    answered(ownerOf('b'))
    return new Response('{}')
  })
  assert.deepEqual(steps, ['POST https://shop.test/logout', 'form'])
  assert.equal(await noteOf('a'), 'of a')
  assert.equal(await noteOf('b'), null)
})

test('a sign-out the server does not answer still sends the form and deletes nobody’s drafts', async () => {
  await fill()
  const steps = await pressSignOut(async () => {
    throw new TypeError('Failed to fetch')
  })
  assert.deepEqual(steps, ['POST https://shop.test/logout', 'form'])
  assert.equal(await noteOf('a'), 'of a')
  assert.equal(await noteOf('b'), 'of b')
})

test('a tab that wrote a draft again before it heard the sign-out deletes it', async () => {
  let sent = ''
  const { setItem } = localStorage
  localStorage.setItem = (key, value) => {
    if (key === 'faifosuite:cache-logout') sent = value
    setItem(key, value)
  }
  await fill()
  const drafts = await open('a')
  answered(ownerOf('a'))
  forgetSignedOut()
  // The other tab: its cache went first, and its composer wrote what it still held.
  drafts.setItem('note', '1')
  await written()
  // This write is still being encrypted when the sign-out arrives.
  drafts.setItem('note', '2')
  onAppCacheLogout(() => drafts.close(), new AbortController().signal)
  const heard = (newValue: string | null) =>
    window.dispatchEvent(Object.assign(new Event('storage'), { key: 'faifosuite:cache-logout', newValue }))
  heard(sent)
  heard(null)
  drafts.setItem('note', '3')
  await written()
  assert.equal(await noteOf('a'), null)
  assert.equal(await noteOf('b'), 'of b')
})
